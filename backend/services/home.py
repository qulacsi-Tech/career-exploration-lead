from sqlalchemy import select
"""Home service — assembles the single aggregated home-page response."""

from sqlalchemy.ext.asyncio import AsyncSession

from schemas.home import (
    HomeCopySchema,
    HomeFieldSchema,
    HeroItemSchema,
    CareerPanelLinkSchema,
    CareerPanelSchema,
    DataHighlightLinkSchema,
    DataHighlightSchema,
    HomeDataSchema,
    RecommendedUniversitySchema,
    StreamCountSchema,
)
from services.article import ArticleService
from services.college import CollegeService
from services.exam import ExamService
from services.location import LocationService
from services.program import ProgramService

# These panels are CMS-managed in Phase 2; for now they are defined as constants
# that match the mock-data.ts careerPanels exactly.
_CAREER_PANELS = [
    CareerPanelSchema(
        title="Featured Classes",
        viewAllHref="/classes",
        links=[
            CareerPanelLinkSchema(label="Paul University", href="/college/paul-university"),
            CareerPanelLinkSchema(label="K. R. Mangalam University", href="/college/kr-mangalam-university"),
            CareerPanelLinkSchema(label="Swarnam Startup and Innovation University", href="/college/swarnam-university"),
            CareerPanelLinkSchema(label="Science", href="/science/colleges"),
            CareerPanelLinkSchema(label="Arts", href="/arts/colleges"),
            CareerPanelLinkSchema(label="Commerce", href="/commerce/colleges"),
            CareerPanelLinkSchema(label="Pharmacy", href="/pharmacy/colleges"),
            CareerPanelLinkSchema(label="Law", href="/law/colleges"),
            CareerPanelLinkSchema(label="Paramedical", href="/paramedical/colleges"),
        ],
    ),
    CareerPanelSchema(
        title="Important Exams",
        viewAllHref="/exams",
        links=[
            CareerPanelLinkSchema(label="JEE Main", href="/exams/jee-main"),
            CareerPanelLinkSchema(label="JEE Advanced", href="/exams/jee-advanced"),
            CareerPanelLinkSchema(label="TS EAMCET", href="/exams/ts-eamcet"),
            CareerPanelLinkSchema(label="WBJEE", href="/exams/wbjee"),
            CareerPanelLinkSchema(label="VITEEE", href="/exams/viteee"),
        ],
    ),
    CareerPanelSchema(
        title="Top Cities",
        viewAllHref="/locations",
        links=[
            CareerPanelLinkSchema(label="Maharashtra", href="/location/maharashtra"),
            CareerPanelLinkSchema(label="Tamil Nadu", href="/location/tamil-nadu"),
            CareerPanelLinkSchema(label="Uttar Pradesh", href="/location/uttar-pradesh"),
            CareerPanelLinkSchema(label="Karnataka", href="/location/karnataka"),
            CareerPanelLinkSchema(label="Rajasthan", href="/location/rajasthan"),
        ],
    ),
    CareerPanelSchema(
        title="Related Courses",
        viewAllHref="/courses",
        links=[
            CareerPanelLinkSchema(label="B. Tech", href="/courses/b-tech"),
            CareerPanelLinkSchema(label="M. Tech", href="/courses/m-tech"),
            CareerPanelLinkSchema(label="Bachelor of Engineering", href="/courses/be"),
            CareerPanelLinkSchema(label="Civil Engineering", href="/courses/civil-engineering"),
            CareerPanelLinkSchema(label="Mechanical Engineering", href="/courses/mechanical-engineering"),
        ],
    ),
]

_DATA_HIGHLIGHTS = [
    DataHighlightSchema(
        slug="college-by-ranking",
        title="College By Ranking",
        description="Compare institutes side by side on NIRF rank, accreditation and placement record before you shortlist.",
        links=[
            DataHighlightLinkSchema(label="Top Engineering Colleges", href="/engineering/colleges"),
            DataHighlightLinkSchema(label="Top Medicine Colleges", href="/medical/colleges"),
            DataHighlightLinkSchema(label="Top Law Colleges", href="/law/colleges"),
            DataHighlightLinkSchema(label="see more", href="/colleges"),
        ],
    ),
    DataHighlightSchema(
        slug="exam",
        title="Exam",
        description="Track registration windows, exam dates, cutoffs and answer keys for every entrance test in one place.",
        links=[
            DataHighlightLinkSchema(label="Top Engineering Exams", href="/engineering/exams"),
            DataHighlightLinkSchema(label="Top Medicine Exams", href="/medical/exams"),
            DataHighlightLinkSchema(label="Top Law Exams", href="/law/exams"),
            DataHighlightLinkSchema(label="see more", href="/exams"),
        ],
    ),
    DataHighlightSchema(
        slug="college-predictors",
        title="College Predictors",
        description="Enter your score and category to see the colleges realistically within reach this admission cycle.",
        links=[
            DataHighlightLinkSchema(label="Top Engineering Colleges", href="/engineering/colleges"),
            DataHighlightLinkSchema(label="Top Medicine Colleges", href="/medical/colleges"),
            DataHighlightLinkSchema(label="Top Law Colleges", href="/law/colleges"),
            DataHighlightLinkSchema(label="see more", href="/predictors"),
        ],
    ),
    DataHighlightSchema(
        slug="rank-predictors",
        title="Rank Predictors",
        description="Turn a raw or percentile score into an expected rank using past years' normalisation data.",
        links=[
            DataHighlightLinkSchema(label="Top Engineering Colleges", href="/engineering/colleges"),
            DataHighlightLinkSchema(label="Top Medicine Colleges", href="/medical/colleges"),
            DataHighlightLinkSchema(label="Top Law Colleges", href="/law/colleges"),
            DataHighlightLinkSchema(label="see more", href="/predictors"),
        ],
    ),
]


async def _stored(db: AsyncSession, key: str, model):
    """A stored content block as typed models. Missing content is an empty section, not an error."""
    from models.site_content import SiteContent
    row = (await db.execute(select(SiteContent).where(SiteContent.key == key))).scalar_one_or_none()
    return [model.model_validate(item) for item in (row.data if row else [])]


async def _stored_value(db: AsyncSession, key: str):
    """A stored content block: a list (such as ordered slugs), or an object. Missing means None."""
    from models.site_content import SiteContent
    row = (await db.execute(select(SiteContent).where(SiteContent.key == key))).scalar_one_or_none()
    return row.data if row else None


async def _hero_items(db: AsyncSession) -> list[HeroItemSchema]:
    """The active hero slides, in the admin's order."""
    from models.hero_item import HeroItem
    rows = (
        await db.execute(select(HeroItem).where(HeroItem.active.is_(True)).order_by(HeroItem.position, HeroItem.headline))
    ).scalars().all()
    return [
        HeroItemSchema(id=str(r.id), headline=r.headline, subheadline=r.subheadline, image=r.image, imageAlt=r.image_alt)
        for r in rows
    ]


async def _home_fields(db: AsyncSession) -> list[HomeFieldSchema]:
    """The fields ticked for the homepage, in the admin's order."""
    from models.home_field import HomeField
    rows = (
        await db.execute(
            select(HomeField).where(HomeField.show_on_home.is_(True), HomeField.archived.is_(False)).order_by(HomeField.home_order, HomeField.name)
        )
    ).scalars().all()
    return [
        HomeFieldSchema(slug=r.slug, name=r.name, icon=r.icon, tagline=r.tagline, badge=r.badge, avgCtc=r.avg_ctc)
        for r in rows
    ]


async def get_home_data(db: AsyncSession) -> HomeDataSchema:
    college_svc = CollegeService(db)
    exam_svc = ExamService(db)
    location_svc = LocationService(db)
    article_svc = ArticleService(db)
    program_svc = ProgramService(db)

    featured_colleges = await college_svc.get_featured(limit=6)
    top_exam_slugs = await _stored_value(db, "home.topExams")
    top_exam_slugs = top_exam_slugs if isinstance(top_exam_slugs, list) else []
    featured_exams = await exam_svc.get_by_slugs(top_exam_slugs[:6])
    locations = await location_svc.list_locations()
    home_locations = await location_svc.list_home_locations()
    articles = await article_svc.get_for_home(limit=3)
    # The newest stories, for the category filter on the homepage news.
    latest_articles = await article_svc.get_recent(limit=40)
    programs = await program_svc.get_recommended(limit=6)
    stream_counts = await college_svc.get_stream_counts()
    universities_raw = await college_svc.get_recommended_universities(limit=6)

    copy_row = await _stored_value(db, "home.copy")
    home_copy = HomeCopySchema.model_validate(copy_row) if isinstance(copy_row, dict) else HomeCopySchema()

    return HomeDataSchema(
        homeCopy=home_copy,
        featuredColleges=featured_colleges,
        featuredExams=featured_exams,
        locations=locations,
        homeLocations=home_locations,
        articles=articles,
        latestArticles=latest_articles,
        recommendedPrograms=programs,
        careerPanels=await _stored(db, "home.careerPanels", CareerPanelSchema),
        recommendedUniversities=[
            RecommendedUniversitySchema(**u) for u in universities_raw
        ],
        dataHighlights=await _stored(db, "home.dataHighlights", DataHighlightSchema),
        heroItems=await _hero_items(db),
        fields=await _home_fields(db),
        streams=[
            StreamCountSchema(
                slug=s["name"].lower().replace(" ", "-"),
                name=s["name"],
                count=s["count"],
            )
            for s in stream_counts
        ],
    )
