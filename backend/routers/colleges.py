import random
from typing import Optional

from fastapi import APIRouter, Query

from core.dependencies import DbSession
from schemas.college import CollegeDetailSchema, CollegeFilterParams, CollegeListSchema
from schemas.common import ListResponse, Meta, SuccessResponse
from services.college import CollegeService
from services.collections import CollectionService
from routers.nav_menu import menu_settings
from services.listing_priority import resolve_priorities

router = APIRouter(prefix="/colleges", tags=["colleges"])


@router.get("", response_model=ListResponse[CollegeListSchema])
async def list_colleges(
    db: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    stream: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    ownership: Optional[str] = Query(None),
    course: Optional[str] = Query(None),
    mode: Optional[str] = Query(None),
    approval: Optional[str] = Query(None),
    exam: Optional[str] = Query(None),
    fees_min: Optional[int] = Query(None),
    fees_max: Optional[int] = Query(None),
    ranking_max: Optional[int] = Query(None),
    ranking_list: Optional[str] = Query(None),
    specialisation: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    credential: Optional[str] = Query(None),
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    sort: str = Query("popularity"),
    featured: Optional[bool] = Query(None),
    q: Optional[str] = Query(None),
    collection: Optional[str] = Query(None, max_length=200),
    menu: Optional[str] = Query(None, max_length=300),
    seed: Optional[int] = Query(None, description="Who takes a place that several colleges share; a new value shuffles them"),
):
    params = CollegeFilterParams(
        page=page, limit=limit, stream=stream, city=city, state=state,
        ownership=ownership, course=course, mode=mode, approval=approval,
        exam=exam, fees_min=fees_min, fees_max=fees_max, ranking_max=ranking_max, ranking_list=ranking_list,
        specialisation=specialisation, level=level, credential=credential, min_rating=min_rating,
        sort=sort, featured=featured, q=q,
    )
    if collection:
        # A hand-picked collection lists its own colleges; any other filter still narrows them.
        picked = await CollectionService(db).picked(collection)
        if picked:
            params.slugs, params.order_list = picked
    if menu:
        # A header-menu link can leave some institutes out of the list it opens, and put some first.
        excluded, priority = await menu_settings(db, menu)
        params.exclude_slugs = excluded or None
        params.priority = priority or None
    # Priority is a place in the list. Colleges sharing a place take turns: a new seed (a page opened afresh)
    # shuffles them, and the pages of one visit keep the seed they started with.
    promoted = await resolve_priorities(db, params)
    if params.ranking_list:
        # A ranking list's page keeps the list's own order (sponsored colleges first by priority, then rank); only a
        # header-menu link's own priorities may still move colleges.
        promoted = [(dict(params.priority), True)] if params.priority else []
    if promoted and sort == "popularity" and not params.slugs:
        params.slot_priority = promoted
        params.seed = seed if seed is not None else random.SystemRandom().randrange(1, 2**31)
    svc = CollegeService(db)
    colleges, meta = await svc.list_colleges(params)
    return ListResponse[CollegeListSchema](data=colleges, meta=meta)


@router.get("/facets", response_model=SuccessResponse[dict])
async def get_facets(db: DbSession):
    """Filter-menu options for the listing, from the directory's own data."""
    return SuccessResponse[dict](data=await CollegeService(db).facets())


@router.get("/filter-entities", response_model=SuccessResponse[list])
async def get_filter_entities(db: DbSession):
    """Every option a list can be narrowed by with its number: what the list's addresses are made from."""
    from services.filter_entities import sync_and_list

    return SuccessResponse[list](data=await sync_and_list(db))


@router.get("/slugs", response_model=SuccessResponse[list])
async def get_all_slugs(db: DbSession):
    """Used by Next.js generateStaticParams at build time."""
    svc = CollegeService(db)
    slugs = await svc.get_all_slugs()
    return SuccessResponse[list](data=slugs)


@router.get("/similar", response_model=SuccessResponse[list])
async def get_similar_colleges(
    db: DbSession,
    slug: str = Query(..., description="Slug of the reference college"),
    limit: int = Query(8, ge=1, le=20),
):
    """Return colleges similar to the given slug (same stream first).
    Used by the college detail page peer grid."""
    svc = CollegeService(db)
    similar = await svc.get_similar(slug, limit=limit)
    return SuccessResponse[list](data=similar)


@router.get("/{slug}", response_model=SuccessResponse[CollegeDetailSchema])
async def get_college(slug: str, db: DbSession):
    svc = CollegeService(db)
    # Fire-and-forget view increment (non-critical)
    try:
        await svc.increment_views(slug)
    except Exception:
        pass
    college = await svc.get_college(slug)
    return SuccessResponse[CollegeDetailSchema](data=college)


@router.get("/{slug}/related", response_model=SuccessResponse[list])
async def get_related_colleges(
    slug: str,
    db: DbSession,
    limit: int = Query(3, ge=1, le=10),
):
    svc = CollegeService(db)
    related = await svc.get_related(slug, limit=limit)
    return SuccessResponse[list](data=related)
