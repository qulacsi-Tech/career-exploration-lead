"""The numbered options behind the colleges list's addresses (see models/filter_entity.py)."""

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models.course_catalogue import CourseCatalogue
from models.filter_entity import FilterEntity
from models.ranking import RankingList
from repositories.college import CollegeRepository, _CREDENTIAL_PATTERNS

# The filter each type code stands for.
KEY_OF_CODE = {
    "c": "course", "sm": "stream", "sp": "specialisation", "ct": "city", "st": "state", "ex": "exam", "tc": "ownership",
    "pm": "mode", "ag": "ranking_list", "ap": "approval", "lv": "level", "cr": "credential",
}
# Options that are fixed words, not read from the directory.
_FIXED = {
    "tc": ["Private", "Government", "Deemed"],
    "lv": ["UG", "PG", "Doctorate"],
    "cr": ["Degree", *_CREDENTIAL_PATTERNS.keys()],
}


async def _wanted(db: AsyncSession) -> dict[str, list[tuple[str, str]]]:
    """Every option a list can be narrowed by right now: code -> [(value, label)]."""
    facets = await CollegeRepository(db).facets()
    lists = (await db.execute(select(RankingList.slug, RankingList.name).where(RankingList.archived.is_(False)))).all()
    same = lambda names: [(n, n) for n in names]  # noqa: E731
    wanted = {
        "c": same(facets["courses"]), "sm": same(facets["streams"]), "sp": same(facets["specialisations"]),
        "ct": same(facets["cities"]), "st": same(facets["states"]), "ex": same(facets["exams"]), "pm": same(facets["modes"]),
        "ap": same(facets["approvals"]), "ag": [(slug, name) for slug, name in lists],
    }
    for code, values in _FIXED.items():
        wanted[code] = same(values)
    return wanted


async def sync_and_list(db: AsyncSession) -> list[dict]:
    """Gives every current option a row (new ones get the next number), retires the ones that are gone, and returns
    the live ones as {id, code, key, value, label}."""
    wanted = await _wanted(db)
    rows = [{"type_code": code, "value": value, "label": label, "is_active": True} for code, pairs in wanted.items() for value, label in pairs]
    if rows:
        stmt = insert(FilterEntity).values(rows)
        # A label that changed (a ranking list renamed) follows; the number stays.
        stmt = stmt.on_conflict_do_update(
            constraint="uq_filter_entity_type_value", set_={"label": stmt.excluded.label, "is_active": True}
        )
        await db.execute(stmt)
    present = {(r["type_code"], r["value"]) for r in rows}
    existing = (await db.execute(select(FilterEntity))).scalars().all()
    gone = [e.id for e in existing if e.is_active and (e.type_code, e.value) not in present]
    if gone:
        await db.execute(update(FilterEntity).where(FilterEntity.id.in_(gone)).values(is_active=False))
    await db.commit()
    live = (await db.execute(select(FilterEntity).where(FilterEntity.is_active.is_(True)).order_by(FilterEntity.id))).scalars().all()
    # A course's address carries the words of the courses marked similar to it: /mba-pgdm-bba-c3.
    names = {slug: name for slug, name in (await db.execute(select(CourseCatalogue.slug, CourseCatalogue.name).where(CourseCatalogue.is_published.is_(True)))).all()}
    similar = {
        name: [names[s] for s in (slugs or []) if s in names]
        for name, slugs in (await db.execute(select(CourseCatalogue.name, CourseCatalogue.similar_slugs).where(CourseCatalogue.is_published.is_(True)))).all()
    }
    out = []
    for e in live:
        item = {"id": e.id, "code": e.type_code, "key": KEY_OF_CODE[e.type_code], "value": e.value, "label": e.label}
        if e.type_code == "c" and similar.get(e.value):
            item["similar"] = similar[e.value]
        out.append(item)
    return out
