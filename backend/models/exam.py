import uuid
import enum

from sqlalchemy import Boolean, Column, DateTime, Enum, Integer, Sequence, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID

from core.database import Base


class ExamLevel(str, enum.Enum):
    NATIONAL = "National"
    STATE = "State"


class Exam(Base):
    __tablename__ = "exams"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug = Column(String(200), nullable=False, unique=True, index=True)
    # The short number in the page's address (/x/<public_id>-<slug>). The UUID stays the key.
    public_id = Column(Integer, Sequence("exams_public_id_seq"), nullable=False, unique=True, index=True)
    name = Column(String(500), nullable=False)
    # Used where space is tight (menus, headings). Empty: the full name.
    short_name = Column(String(100), nullable=False, default="", server_default="")
    conducting_body = Column(String(200), nullable=False)
    level = Column(Enum(ExamLevel, values_callable=lambda e: [m.value for m in e]), nullable=False, index=True)
    description = Column(Text, nullable=False)
    # The description built with the news section editor: [{"heading", "blocks": [...]}]. Empty: the page shows
    # `description`. When set, `description` holds its plain text (cards, search snippet, meta tags).
    description_sections = Column(JSONB, nullable=False, default=list, server_default="[]")
    registration_closes = Column(String(50), nullable=True)
    exam_date = Column(String(50), nullable=True)
    stream = Column(String(100), nullable=True, index=True)
    is_featured = Column(Boolean, nullable=False, default=False, index=True)
    # Extended detail fields
    mode = Column(String(50), nullable=True)           # Online | Offline | Hybrid
    frequency = Column(String(100), nullable=True)     # e.g. "Once a year"
    application_fee = Column(String(100), nullable=True)
    official_site = Column(String(300), nullable=True)
    duration_minutes = Column(Integer, nullable=True)
    sections = Column(JSONB, nullable=True)            # ["VARC", "DILR", "QA"]
    # Detail page content, written in the admin. Empty: the page leaves the section out.
    eligibility = Column(Text, nullable=False, default="", server_default="")
    syllabus = Column(Text, nullable=False, default="", server_default="")
    faqs = Column(JSONB, nullable=False, default=list, server_default="[]")  # [{"question", "answer"}]
    # Extra page content built in the admin with the same section editor as news: [{"heading", "blocks": [...]}].
    content_sections = Column(JSONB, nullable=False, default=list, server_default="[]")
    # The headings and short lines on the exam's page, by key (see PAGE_TEXT_KEYS in routers/admin.py). Empty: usual wording.
    page_text = Column(JSONB, nullable=False, default=dict, server_default="{}")
    # Where each college accepting the exam is listed on its page: college slug -> place (1 first). Others follow.
    college_priority = Column(JSONB, nullable=False, default=dict, server_default="{}")
    # Card photo: /images/... (shipped) or /api/uploads/... (uploaded in the admin).
    image = Column(String(200), nullable=False, default="", server_default="")
    # The picture at the top of the exam's own page. Empty: the page uses `image`, the card's photo.
    page_image = Column(String(200), nullable=False, default="", server_default="")
    # Eligibility and syllabus built with the section editor; `eligibility` and `syllabus` hold their plain text.
    eligibility_sections = Column(JSONB, nullable=False, default=list, server_default="[]")
    syllabus_sections = Column(JSONB, nullable=False, default=list, server_default="[]")
    # Previous years' papers: [{"id", "year", "slot", "paperUrl", "answerUrl"}].
    papers = Column(JSONB, nullable=False, default=list, server_default="[]")
    # Added to the real number of students wherever the practice tests show a count. 0: the real number alone.
    virtual_students = Column(Integer, nullable=False, default=0, server_default="0")
    # The badge on the exam's card: Upcoming, Live, Expired or any words. Empty: no badge.
    status_label = Column(String(40), nullable=False, default="", server_default="")
    # Place on the exams listing set in the admin: 1 is first. Null: the usual order (soonest exam first).
    listing_priority = Column(Integer, nullable=True)
    # SEO set in the admin: metaTitle, canonical, metaDescription, ogImage, schemaType, robots. Empty: site defaults.
    seo = Column(JSONB, nullable=False, default=dict, server_default="{}")
    # Archived exams are hidden from the public site; the admin can restore them.
    archived = Column(Boolean, nullable=False, default=False, server_default="false", index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
