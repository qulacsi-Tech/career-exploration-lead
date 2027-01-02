"""Pydantic schemas for College and related sub-resources.

All response field names are camelCase to match the TypeScript frontend types
defined in src/lib/mock-data.ts.
"""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict

from schemas.college_detail import AdditionalFee, AlertItem, ArticleItem, Faculty, Faq, GalleryItem, MediaItem, Seo, VideoItem


# ── Sub-resource schemas ──────────────────────────────────────────────────────

class RankingSchema(BaseModel):
    authority: str
    rank: int

    model_config = ConfigDict(populate_by_name=True)


class RankingRow(BaseModel):
    """One ranking a college holds: the list's name (with its year) and its place in it."""

    name: str
    rank: int
    # For the college page's Rankings tab: which list, who publishes it, its category and the score.
    slug: str = ""
    authority: str = ""
    stream: str = ""
    score: str = ""
    shortName: str = ""  # the list's short name where the admin set one, for tight spots such as the listing card


class RatingBreakdownSchema(BaseModel):
    label: str
    score: float

    model_config = ConfigDict(populate_by_name=True)


class CourseSchema(BaseModel):
    name: str
    specialisation: str = ""
    duration: str
    mode: str
    fees: str
    exams: List[str]
    eligibility: str = ""
    seats: Optional[int] = None
    onlineOffered: bool = False
    onlineDuration: str = ""
    onlineFees: str = ""
    certificateOffered: bool = False
    certificateName: str = ""

    model_config = ConfigDict(populate_by_name=True)


class PlacementBreakdownSchema(BaseModel):
    category: str = ""
    course: str = ""
    specialisation: str = ""
    average: str = ""
    highest: str = ""
    placed: Optional[int] = None
    students: Optional[int] = None

    model_config = ConfigDict(populate_by_name=True)


class RecruiterBrief(BaseModel):
    """A recruiting company as the page shows it: the name, its logo (empty: none) and what to show: the logo, the name or both."""

    name: str
    logo: str = ""
    display: Literal["logo", "name", "both"] = "logo"


class PlacementSchema(BaseModel):
    # The batch: it began in `yearStart` (None: a single year) and ended in `year`.
    yearStart: Optional[int] = None
    year: int
    average: str
    median: str
    highest: str
    topRecruiters: List[str]
    # The same companies with their logos, in the same order. Filled on the college page only.
    recruiters: List[RecruiterBrief] = []
    placedPercent: Optional[int] = None
    # By category, course and specialisation, as the admin entered them.
    breakdown: List[PlacementBreakdownSchema] = []

    model_config = ConfigDict(populate_by_name=True)


class CutoffSchema(BaseModel):
    exam: str
    # The caste category: General, OBC, SC, ST...
    category: str
    # Empty: every programme.
    course: str = ""
    specialisation: str = ""
    score: str

    model_config = ConfigDict(populate_by_name=True)


class ReviewSchema(BaseModel):
    id: str = ""
    author: str
    course: str
    batch: str
    verified: bool
    date: str
    rating: float
    body: str
    # True when the student has changed it since writing it.
    edited: bool = False

    model_config = ConfigDict(populate_by_name=True)


# ── List-view schema (used in /colleges listing, home page, related) ──────────

class CollegeListSchema(BaseModel):
    """Lightweight college representation — fields consumed by CollegeCard and TopCollegeCard."""

    slug: str
    # The number after the slug in the page's address.
    publicId: int = 0
    name: str
    # The college's own short name (BIMS Bengaluru) where an admin saved one; search matches it too.
    shortName: str = ""
    city: str
    state: str
    ownership: str
    stream: str
    # draft | published | archived. The public site only ever receives published ones.
    status: str = "published"
    ranking: RankingSchema
    rating: float
    reviewCount: int
    coursesOffered: int
    feesRange: Optional[str]
    examsAccepted: List[str]
    tags: List[str]
    approvals: List[str]
    # First course for TopCollegeCard footer band
    courses: List[CourseSchema] = []
    # Card and hero photo. Empty: the card shows no photo.
    image: str = ""
    # The college's logo and brochure, from its page record. Empty: none uploaded.
    logo: str = ""
    brochureUrl: str = ""
    # Taking applications right now (set in the admin's College Info).
    admissionsOpen: bool = False
    # A banner per ranking list (by its slug) for the Rankings tab, uploaded in the admin.
    rankingBanners: dict[str, str] = {}
    # Awards the college has won, for its Rankings tab and overview.
    awards: List[dict] = []
    # The words and layout of the Rankings tab, written in the admin.
    rankingsPage: dict = {}
    # Headings and descriptions the admin reworded, by key.
    pageText: dict[str, str] = {}
    # Pictures and videos under each written tab.
    tabMedia: dict[str, list[dict]] = {}
    # Listing badges: all three are ticked in the admin. `viewCount` is the page visits counted so far.
    isFeatured: bool = False
    isTopRated: bool = False
    isMostViewed: bool = False
    viewCount: int = 0
    # The default priority set in the admin (1 first); None when the college has none.
    priority: Optional[int] = None
    # Its NIRF rank, kept apart from `ranking` (which a ranking-list page swaps for the list's own rank).
    nirfRank: Optional[int] = None
    # Slug of the ranking list pinned on the Rankings tab by the admin (empty: none).
    pinnedRanking: str = ""
    # The newest placement year's figures, for the listing card. Empty when it has none.
    placementAverage: str = ""
    placementHighest: str = ""
    # Every ranking list it is in, best first, for the listing card's hover. Only filled on the listing.
    allRankings: List[RankingRow] = []

    model_config = ConfigDict(populate_by_name=True)


# ── Detail schema (used by /college/[slug]) ───────────────────────────────────

class CollegeDetailSchema(CollegeListSchema):
    """Full college profile."""

    established: Optional[int]
    about: Optional[str]
    ratingBreakdown: List[RatingBreakdownSchema]
    placement: Optional[PlacementSchema]
    cutoffs: List[CutoffSchema]
    reviews: List[ReviewSchema]
    # Every year's placement record, newest first. `placement` is the latest.
    placements: List[PlacementSchema] = []
    # The editor-written parts of the page.
    tagline: str = ""
    locality: str = ""
    # When the record was last saved (ISO date).
    updatedAt: str = ""
    faculty: Faculty = Faculty()
    additionalFees: List[AdditionalFee] = []
    faqs: List[Faq] = []
    similarSlugs: List[str] = []
    seo: Seo = Seo()
    gallery: List[GalleryItem] = []
    videos: List[VideoItem] = []
    media: List[MediaItem] = []
    alerts: List[AlertItem] = []
    articles: List[ArticleItem] = []
    tabs: dict = {}
    tabHeaders: dict = {}

    model_config = ConfigDict(populate_by_name=True)


# ── Request schemas ───────────────────────────────────────────────────────────

class CollegeFilterParams(BaseModel):
    """Query-parameter bag for the college listing endpoint."""

    page: int = 1
    limit: int = 20
    stream: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    ownership: Optional[str] = None
    course: Optional[str] = None
    mode: Optional[str] = None
    approval: Optional[str] = None
    exam: Optional[str] = None
    fees_min: Optional[int] = None
    fees_max: Optional[int] = None
    ranking_max: Optional[int] = None
    # Slug of a ranking list: only the colleges in it, best rank first when sorted by popularity.
    ranking_list: Optional[str] = None
    # Listing facets. `specialisation` matches course names ("MBA Finance"),
    # `level` is UG | PG | Doctorate, `credential` is Degree | Diploma, and the
    # fee bounds are in lakh rupees against the college's lowest fee.
    specialisation: Optional[str] = None
    level: Optional[str] = None
    credential: Optional[str] = None
    min_rating: Optional[float] = None
    sort: str = "popularity"
    # Only the admin asks for anything but published: "all", "draft" or "archived".
    status: Optional[str] = None
    featured: Optional[bool] = None
    q: Optional[str] = None
    # A hand-picked collection: only these colleges, in this order (the popularity sort), best rank in
    # `order_list` first when one is named. Everything else in the bag still narrows them.
    slugs: Optional[List[str]] = None
    order_list: Optional[str] = None
    # Colleges a header-menu link leaves out.
    exclude_slugs: Optional[List[str]] = None
    # A header-menu link's own priorities, slug -> 1, 2, 3...: those colleges come first, in that order.
    priority: Optional[dict[str, int]] = None
    # Priority as a place in the list (see services/priority_slots.py), for the popularity order: one
    # (slug -> number, is_slot_layer) per level, broadest first. When set, the list is arranged in code
    # and the database does not order by priority.
    slot_priority: Optional[list[tuple[dict[str, int], bool]]] = None
    # Decides who takes a place several colleges share; the same seed keeps the pages of one visit together.
    seed: Optional[int] = None
