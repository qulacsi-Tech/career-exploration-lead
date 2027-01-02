"""Search service — queries Meilisearch if available, falls back to Postgres ilike."""

from typing import Optional

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from services.college_match import college_matches, looks_like_acronym
from models.college import College
from models.course_catalogue import CourseCatalogue
from models.exam import Exam
from models.location import Location
from models.specialisation import Specialisation
from schemas.search import SearchCollegeResult, SearchCourseResult, SearchExamResult, SearchLocationResult, SearchResultsSchema, SearchSpecialisationResult


async def _pg_colleges(db: AsyncSession, q: str, limit: int) -> list[SearchCollegeResult]:
    """Published colleges whose name, city, saved short name or initials match."""
    rows = (
        await db.execute(
            select(College.slug, College.name, College.city, College.stream)
            .where(college_matches(q), College.status == "published")
            .order_by(College.name)
            .limit(limit)
        )
    ).fetchall()
    return [SearchCollegeResult(slug=r.slug, name=r.name, city=r.city, stream=r.stream) for r in rows]


async def _pg_search(db: AsyncSession, q: str, limit: int) -> SearchResultsSchema:
    """Simple PostgreSQL ILIKE fallback."""
    term = f"%{q}%"

    exam_rows = (
        await db.execute(
            select(Exam.slug, Exam.name).where(Exam.name.ilike(term)).limit(limit)
        )
    ).fetchall()

    loc_rows = (
        await db.execute(
            select(Location.slug, Location.name).where(Location.name.ilike(term)).limit(limit)
        )
    ).fetchall()

    return SearchResultsSchema(
        colleges=await _pg_colleges(db, q, limit),
        exams=[SearchExamResult(slug=r.slug, name=r.name) for r in exam_rows],
        locations=[SearchLocationResult(slug=r.slug, name=r.name) for r in loc_rows],
    )


async def _courses(db: AsyncSession, q: str, limit: int, stream: Optional[str]) -> list[SearchCourseResult]:
    """Courses from the catalogue whose name (or full name) matches."""
    term = f"%{q}%"
    stmt = (
        select(CourseCatalogue.slug, CourseCatalogue.name, CourseCatalogue.full_name, CourseCatalogue.stream)
        .where(CourseCatalogue.is_published.is_(True), or_(CourseCatalogue.name.ilike(term), CourseCatalogue.full_name.ilike(term)))
        .order_by(CourseCatalogue.name)
        .limit(limit)
    )
    if stream:
        stmt = stmt.where(CourseCatalogue.stream.ilike(stream))
    rows = (await db.execute(stmt)).fetchall()
    return [SearchCourseResult(slug=r.slug, name=r.name, fullName=r.full_name or "", stream=r.stream or "") for r in rows]


async def _specialisations(db: AsyncSession, q: str, limit: int) -> list[SearchSpecialisationResult]:
    """Specialisations (Finance, Mechanical, ...) whose name, or whose course's name, matches."""
    term = f"%{q}%"
    rows = (
        await db.execute(
            select(Specialisation.slug, Specialisation.name, Specialisation.course_name, Specialisation.stream)
            .where(Specialisation.archived.is_(False), or_(Specialisation.name.ilike(term), Specialisation.course_name.ilike(term)))
            .order_by(Specialisation.name)
            .limit(limit)
        )
    ).fetchall()
    return [SearchSpecialisationResult(slug=r.slug, name=r.name, courseName=r.course_name or "", stream=r.stream or "") for r in rows]


async def search(db: AsyncSession, q: str, limit: int = 10, stream: Optional[str] = None, kind: Optional[str] = None) -> SearchResultsSchema:
    """What matches. `kind` narrows it to one of colleges, courses, specialisations, exams or cities; `stream` to a
    category's colleges and courses."""
    want = lambda name: kind in (None, name)  # noqa: E731
    results = SearchResultsSchema(colleges=[], exams=[], locations=[], courses=[], specialisations=[])
    if want("colleges") or want("exams") or want("cities"):
        # A little more is read when a stream narrows the colleges afterwards, so the narrowed list is still full.
        found = await _search_colleges_exams_locations(db, q, limit * 3 if stream else limit)
        if want("colleges"):
            colleges = found.colleges
            if stream:
                wanted = stream.strip().lower()
                colleges = [c for c in colleges if (c.stream or "").lower() == wanted]
            results.colleges = colleges[:limit]
        if want("exams"):
            results.exams = found.exams[:limit]
        if want("cities"):
            results.locations = found.locations[:limit]
    if want("courses"):
        results.courses = await _courses(db, q, limit, stream)
    if want("specialisations"):
        results.specialisations = await _specialisations(db, q, limit)
    return results


async def _search_colleges_exams_locations(db: AsyncSession, q: str, limit: int = 10) -> SearchResultsSchema:
    """Try Meilisearch first; fall back to Postgres on any error."""
    try:
        import meilisearch  # type: ignore

        client = meilisearch.Client(settings.MEILISEARCH_URL, settings.MEILISEARCH_API_KEY)

        college_hits = client.index("colleges").search(q, {"limit": limit}).get("hits", [])
        exam_hits = client.index("exams").search(q, {"limit": limit}).get("hits", [])
        loc_hits = client.index("locations").search(q, {"limit": limit}).get("hits", [])

        colleges = [
            SearchCollegeResult(slug=h.get("slug", ""), name=h.get("name", ""), city=h.get("city", ""), stream=h.get("stream", ""))
            for h in college_hits
        ]
        if looks_like_acronym(q):
            # The search index knows names, not initials or saved short names: "BIMS" is looked up in the database
            # too, and those colleges come first.
            by_initials = await _pg_colleges(db, q, limit)
            seen = {c.slug for c in by_initials}
            colleges = (by_initials + [c for c in colleges if c.slug not in seen])[:limit]

        return SearchResultsSchema(
            colleges=colleges,
            exams=[
                SearchExamResult(slug=h.get("slug", ""), name=h.get("name", ""))
                for h in exam_hits
            ],
            locations=[
                SearchLocationResult(slug=h.get("slug", ""), name=h.get("name", ""))
                for h in loc_hits
            ],
        )
    except Exception:
        # Meilisearch not available / not seeded — fall back to DB
        return await _pg_search(db, q, limit)
