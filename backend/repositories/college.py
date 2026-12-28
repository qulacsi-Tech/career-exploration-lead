"""College repository — all DB queries for colleges and related sub-resources."""

from typing import List, Optional, Tuple
from uuid import UUID

from sqlalchemy import Numeric, String, and_, case, cast, func, literal, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models.college import College
from models.course import Course
from models.course_catalogue import CourseCatalogue
from models.specialisation import Specialisation
from models.cutoff import Cutoff
from models.placement import Placement
from models.ranking import RankingEntry, RankingList
from models.review import Review
from services.priority_slots import arrange_layers
from schemas.college import CollegeFilterParams


# Course-name patterns behind the level and credential facets. Courses carry no
# level column, so it is read from the name the way a reader would: "B.Tech" is
# undergraduate, "MBA" postgraduate, "Ph.D." doctoral.
_LEVEL_PATTERNS = {
    "UG": ["B.%", "BBA%", "BCA%", "MBBS%", "BDS%", "B %"],
    "PG": ["M.%", "MBA%", "MCA%", "PGDM%", "PG %", "MD %", "MS %", "Executive MBA%"],
    "Doctorate": ["Ph.D%", "PhD%", "Doctor%"],
}
_CREDENTIAL_PATTERNS = {
    "Diploma": ["%diploma%", "PGDM%"],
    "Doctorate": ["Ph.D%", "PhD%", "Doctor%"],
}


def _min_fee_lakh():
    """The lowest fee in a college's `fees_range`, in lakh rupees.

    `fees_range` is editor-written text: "₹9.5L - 21L", "₹65K-3L", "INR 4,00,000".
    The first number is the lowest. Its unit (K, L, Cr) is read from just after
    it, falling back to the last unit in the text for "₹5-10L"; a bare figure of
    1000 or more is rupees. Anything unparseable gives NULL, which no fee bound
    matches.
    """
    text = func.replace(College.fees_range, ",", "")
    num = cast(func.substring(text, r"([0-9]+\.?[0-9]*)"), Numeric)
    unit = func.upper(
        func.coalesce(
            func.substring(text, r"^[^0-9]*[0-9]+\.?[0-9]*\s*([KkLlCc])"),
            func.substring(text, r"([KkLlCc])[A-Za-z]*\s*$"),
        )
    )
    return case(
        (unit == "K", num / 100),
        (unit == "L", num),
        (unit == "C", num * 100),
        (num >= 1000, num / 100000),
        else_=num,
    )


def _course_matches(*conditions):
    # EXISTS keeps one row per college, unlike a join.
    return College.courses.any(and_(*conditions))


def _name_like(patterns):
    return or_(*[Course.name.ilike(p) for p in patterns])


def _apply_filters(stmt, params: CollegeFilterParams, course_names: Optional[List[str]] = None):
    """Apply all optional filter/sort criteria to an existing SELECT statement.

    `course_names` is the course asked for plus the courses the admin marked similar to it (MBA, PGDM, BBA)."""
    # The public site shows published colleges; the admin list asks for "all" or one status.
    if params.status != "all":
        stmt = stmt.where(College.status == (params.status or "published"))
    if params.stream:
        # The first category, or any of the several a college can be listed under.
        stmt = stmt.where(or_(College.stream.ilike(f"%{params.stream}%"), cast(College.streams, String).ilike(f"%{params.stream}%")))
    if params.city:
        stmt = stmt.where(College.city.ilike(f"%{params.city}%"))
    if params.state:
        stmt = stmt.where(College.state.ilike(f"%{params.state}%"))
    if params.ownership:
        stmt = stmt.where(College.ownership == params.ownership)
    if params.featured is not None:
        stmt = stmt.where(College.is_featured == params.featured)
    if params.approval:
        # JSONB array contains
        stmt = stmt.where(College.approvals.contains([params.approval]))
    if params.exam:
        stmt = stmt.where(College.exams_accepted.contains([params.exam]))
    if params.course:
        # Matches the course name itself or a variant ("MBA" vs "MBA (Online)").
        # EXISTS keeps one row per college, unlike a join.
        # A college with any one of the similar courses is listed, once.
        asked = course_names or [params.course]
        stmt = stmt.where(
            College.courses.any(
                or_(*[c for name in asked for c in (Course.name.ilike(name), Course.name.ilike(f"{name} %"))])
            )
        )
    if params.mode:
        stmt = stmt.where(_course_matches(Course.mode.ilike(f"%{params.mode}%")))
    if params.specialisation:
        stmt = stmt.where(
            _course_matches(or_(Course.name.ilike(f"%{params.specialisation}%"), Course.specialisation.ilike(f"%{params.specialisation}%")))
        )
    if params.level in _LEVEL_PATTERNS:
        stmt = stmt.where(_course_matches(_name_like(_LEVEL_PATTERNS[params.level])))
    if params.credential == "Degree":
        # Everything that is neither a diploma nor a doctorate.
        stmt = stmt.where(
            _course_matches(
                ~_name_like(_CREDENTIAL_PATTERNS["Diploma"] + _CREDENTIAL_PATTERNS["Doctorate"])
            )
        )
    elif params.credential in _CREDENTIAL_PATTERNS:
        stmt = stmt.where(_course_matches(_name_like(_CREDENTIAL_PATTERNS[params.credential])))
    if params.fees_min is not None:
        stmt = stmt.where(_min_fee_lakh() >= params.fees_min)
    if params.fees_max is not None:
        stmt = stmt.where(_min_fee_lakh() < params.fees_max)
    if params.min_rating:
        stmt = stmt.where(College.rating >= params.min_rating)
    if params.ranking_max:
        stmt = stmt.where(College.ranking_rank <= params.ranking_max)
    list_rank = None
    if params.ranking_list:
        # The college's rank in that list; a college not in it is left out.
        def _entry(column):
            return (
                select(column)
                .join(RankingList, RankingEntry.ranking_list_id == RankingList.id)
                .where(RankingList.slug == params.ranking_list, RankingList.archived.is_(False), RankingEntry.college_slug == College.slug)
            )

        list_rank = _entry(RankingEntry.rank).scalar_subquery()
        # A sponsored college is in the list without a rank: it comes first, by its priority.
        list_priority = _entry(RankingEntry.priority).scalar_subquery()
        stmt = stmt.where(_entry(RankingEntry.id).exists())
    if params.q:
        term = f"%{params.q}%"
        stmt = stmt.where(
            or_(College.name.ilike(term), College.city.ilike(term), College.about.ilike(term))
        )
    if params.slugs is not None:
        stmt = stmt.where(College.slug.in_(params.slugs))
    if params.exclude_slugs:
        stmt = stmt.where(College.slug.not_in(params.exclude_slugs))

    # A header-menu link's own priorities come before everything else. When priority is handled as a place in the
    # list (slot_priority), the database orders without it and the list is arranged afterwards.
    in_sql = not params.slot_priority
    menu_first = [case(*[(College.slug == s, n) for s, n in params.priority.items()], else_=1000000)] if (params.priority and in_sql) else []

    # The college's own priority (set in the admin; 1 first, none last). On every list page it comes straight
    # after the link's own priorities, so a college with priority 1 leads a NIRF list even if its NIRF rank is 3.
    # On a ranking list's page the list's own order leads instead (sponsored by priority, then rank).
    general_priority = func.coalesce(College.priority, 1000000) if (in_sql and not params.ranking_list) else literal(1000000)

    # Sort
    # Every order ends on the name and id, so ties (most colleges have no reviews yet) fall the same way
    # on every request and on every page, instead of in whatever order the database happens to return.
    if params.sort == "newest":
        stmt = stmt.order_by(College.created_at.desc(), College.id)
    elif params.sort == "rating":
        stmt = stmt.order_by(College.rating.desc(), College.name, College.id)
    elif params.sort == "views":
        stmt = stmt.order_by(College.view_count.desc(), College.name, College.id)
    elif params.sort == "name":
        # A tie-break on id keeps the order stable from one page to the next.
        stmt = stmt.order_by(College.name, College.id)
    elif params.sort == "ranking":
        stmt = stmt.order_by(
            case(
                (or_(College.ranking_rank.is_(None), College.ranking_rank <= 0), 1),
                else_=0,
            ),
            College.ranking_rank.asc(),
            College.review_count.desc(),
            College.name,
            College.id,
        )
    elif params.slugs is not None:  # a hand-picked collection keeps the editor's order, ranked first when a list is named
        position = case(*[(College.slug == slug, i) for i, slug in enumerate(params.slugs)], else_=len(params.slugs))
        if params.order_list:
            picked_rank = (
                select(func.min(RankingEntry.rank))
                .join(RankingList, RankingEntry.ranking_list_id == RankingList.id)
                .where(RankingList.slug == params.order_list, RankingList.archived.is_(False), RankingEntry.college_slug == College.slug)
                .scalar_subquery()
            )
            stmt = stmt.order_by(*menu_first, general_priority, func.coalesce(picked_rank, 1000000), position, College.id)
        else:
            stmt = stmt.order_by(*menu_first, general_priority, position, College.id)
    elif list_rank is not None:  # popularity inside a ranking list: the college's own priority first, then its rank in the list
        stmt = stmt.order_by(
            *menu_first, general_priority, case((list_rank.is_(None), 0), else_=1), func.coalesce(list_priority, 1000000), list_rank, College.id
        )
    else:
        # Popularity (default): the priority set for the link, then the college's default priority, then its
        # NIRF rank (a college with none after those that have one), then how much it is reviewed.
        stmt = stmt.order_by(
            *menu_first,
            general_priority,
            case((or_(College.ranking_rank.is_(None), College.ranking_rank <= 0), 1), else_=0),
            College.ranking_rank.asc(),
            College.review_count.desc(),
            College.name,
            College.id,
        )

    return stmt


# India's 28 states and 8 union territories, for the colleges list's State filter.
INDIAN_STATES = [
    "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
    "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
    "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
    "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
    "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
    "West Bengal",
]


def _with_all_states(found: List[str]) -> List[str]:
    """The full list of states, plus any the colleges hold under another spelling, sorted."""
    known = {s.lower() for s in INDIAN_STATES}
    extra = [s for s in found if s.lower() not in known]
    return sorted([*INDIAN_STATES, *extra], key=str.lower)


class CollegeRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _course_names(self, course: Optional[str]) -> Optional[List[str]]:
        """The course asked for and the published courses marked similar to it, or None when no course was asked for."""
        if not course:
            return None
        row = (await self.db.execute(select(CourseCatalogue).where(CourseCatalogue.name.ilike(course)))).scalars().first()
        names = [course]
        if row is not None and row.similar_slugs:
            similar = (
                await self.db.execute(
                    select(CourseCatalogue.name).where(CourseCatalogue.slug.in_(row.similar_slugs), CourseCatalogue.is_published.is_(True))
                )
            ).scalars().all()
            names += [n for n in similar if n.lower() != course.lower()]
        return names

    async def list(self, params: CollegeFilterParams) -> Tuple[List[College], int]:
        """Return (colleges_page, total_count)."""
        course_names = await self._course_names(params.course)
        # Placements ride along so the listing card can show the newest year's average and highest package.
        base = select(College).options(selectinload(College.courses), selectinload(College.placements))

        if params.slot_priority and params.sort == "popularity":
            # Priority is a place in the list, so the whole list is put in order first and then cut into pages.
            ordered = (await self.db.execute(_apply_filters(select(College.slug), params, course_names))).scalars().all()
            arranged = arrange_layers(list(ordered), params.slot_priority, params.seed)
            offset = (params.page - 1) * params.limit
            wanted = arranged[offset : offset + params.limit]
            if not wanted:
                return [], len(arranged)
            rows = list((await self.db.execute(base.where(College.slug.in_(wanted)))).scalars().unique())
            by_slug = {c.slug: c for c in rows}
            return [by_slug[s] for s in wanted if s in by_slug], len(arranged)

        base = _apply_filters(base, params, course_names)

        # Count
        count_stmt = select(func.count()).select_from(base.subquery())
        total: int = (await self.db.execute(count_stmt)).scalar_one()

        # Page
        offset = (params.page - 1) * params.limit
        page_stmt = base.offset(offset).limit(params.limit)
        result = await self.db.execute(page_stmt)
        colleges = list(result.scalars().unique())
        return colleges, total

    async def get_by_slug(self, slug: str, published_only: bool = True) -> Optional[College]:
        """Return full college with all relations loaded. A draft or archived college is not public."""
        stmt = (
            select(College)
            .where(College.slug == slug, *([College.status == "published"] if published_only else []))
            .options(
                selectinload(College.courses),
                selectinload(College.placements),
                selectinload(College.cutoffs),
                selectinload(College.reviews),
            )
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_related(self, college: College, limit: int = 3) -> List[College]:
        """Return colleges in the same stream, excluding the given college."""
        stmt = (
            select(College)
            .options(selectinload(College.courses))
            .where(College.stream == college.stream, College.id != college.id, College.status == "published")
            .order_by(College.rating.desc(), College.name)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().unique())

    async def facets(self) -> dict:
        """The values the listing's filter menus offer, read from the directory.

        Cities, exams, approvals and modes are whatever colleges actually carry;
        courses and specialisations come from the published catalogue.
        """
        live = College.status == "published"

        async def column(stmt) -> List[str]:
            rows = (await self.db.execute(stmt)).scalars()
            return sorted({str(v).strip() for v in rows if v and str(v).strip()}, key=str.lower)

        # The tree behind the Category > Course > Specialisation filters: which categories each course sits
        # under, and which courses each specialisation sits under.
        course_rows = (await self.db.execute(
            select(CourseCatalogue.name, CourseCatalogue.slug, CourseCatalogue.stream, CourseCatalogue.streams)
            .where(CourseCatalogue.is_published == True)  # noqa: E712
        )).all()
        slug_to_name = {r.slug: r.name for r in course_rows}
        spec_rows = (await self.db.execute(select(Specialisation.name, Specialisation.course_slug, Specialisation.course_slugs).where(Specialisation.archived.is_(False)))).all()

        return {
            "courseStreams": {r.name: list(r.streams or [r.stream]) for r in course_rows},
            "specialisationCourses": {
                r.name: [slug_to_name[c] for c in (r.course_slugs or [r.course_slug]) if c in slug_to_name] for r in spec_rows
            },
            "streams": await column(select(func.jsonb_array_elements_text(College.streams)).where(live).distinct()),
            "cities": await column(select(College.city).where(live).distinct()),
            # Every state and union territory, so the State filter is complete before colleges exist in each;
            # a state the data spells another way is kept too.
            "states": _with_all_states(await column(select(College.state).where(live).distinct())),
            # The states each city sits in, so the City filter narrows to the state picked.
            "cityStates": await self._city_states(live),
            "exams": await column(select(func.jsonb_array_elements_text(College.exams_accepted)).where(live).distinct()),
            "approvals": await column(select(func.jsonb_array_elements_text(College.approvals)).where(live).distinct()),
            "modes": await column(select(Course.mode).where(Course.college_id.in_(select(College.id).where(live))).distinct()),
            "courses": await column(select(CourseCatalogue.name).where(CourseCatalogue.is_published == True)),  # noqa: E712
            "specialisations": await column(select(Specialisation.name).where(Specialisation.archived.is_(False)).distinct()),
        }

    async def _city_states(self, live) -> dict:
        pairs = (await self.db.execute(select(College.city, College.state).where(live).distinct())).all()
        out: dict = {}
        for city, state in pairs:
            city, state = str(city or "").strip(), str(state or "").strip()
            if city and state and state not in out.setdefault(city, []):
                out[city].append(state)
        return out

    async def get_all_slugs(self) -> List[str]:
        """Every published college as `<public id>-<slug>` (its page address) — used by Next.js generateStaticParams."""
        result = await self.db.execute(select(College.slug, College.public_id).where(College.status == "published"))
        return [f"{i}-{s}" for s, i in result.all()]

    async def get_featured(self, limit: int = 6) -> List[College]:
        """Return featured colleges ordered by rating."""
        stmt = (
            select(College)
            .options(selectinload(College.courses))
            .where(College.is_featured == True, College.status == "published")  # noqa: E712
            .order_by(College.rating.desc(), College.name)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().unique())

    async def increment_views(self, slug: str) -> None:
        """Bump view_count by 1 (fire-and-forget, non-critical)."""
        from sqlalchemy import update
        stmt = (
            update(College)
            .where(College.slug == slug)
            .values(view_count=College.view_count + 1)
        )
        await self.db.execute(stmt)
        await self.db.commit()

    async def stream_counts(self) -> List[dict]:
        """Return [{name, count}] for every distinct stream."""
        stmt = (
            select(College.stream, func.count(College.id).label("count"))
            .where(College.status == "published")
            .group_by(College.stream)
            .order_by(func.count(College.id).desc())
        )
        result = await self.db.execute(stmt)
        return [{"name": row.stream, "count": row.count} for row in result]

    async def get_recommended_universities(self, limit: int = 3) -> List[College]:
        """Return featured colleges to show in the Recommended University section."""
        stmt = (
            select(College)
            .where(College.is_featured == True)  # noqa: E712
            .order_by(College.rating.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars())

    async def get_similar(self, college: College, limit: int = 8) -> List[College]:
        """Return colleges similar to the given one — same stream first,
        sorted by rating proximity, excluding the college itself."""
        try:
            conditions = [College.id != college.id, College.status == "published"]
            if college.stream:
                conditions.append(College.stream == college.stream)

            stmt = (
                select(College)
                .options(selectinload(College.courses))
                .where(*conditions)
                .order_by(College.rating.desc())
                .limit(limit)
            )
            result = await self.db.execute(stmt)
            same_stream = list(result.scalars().unique())

            # If we still need more, top up from other streams
            if len(same_stream) < limit:
                needed = limit - len(same_stream)
                existing_ids = [c.id for c in same_stream] + [college.id]
                stmt2 = (
                    select(College)
                    .options(selectinload(College.courses))
                    .where(College.id.notin_(existing_ids), College.status == "published")
                    .order_by(College.rating.desc(), College.name)
                    .limit(needed)
                )
                result2 = await self.db.execute(stmt2)
                same_stream.extend(result2.scalars().unique())

            return same_stream[:limit]
        except Exception:
            return []
