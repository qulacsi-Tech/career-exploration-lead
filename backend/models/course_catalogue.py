"""Course catalogue — the degree-level programmes (MBA, B.Tech, MBBS etc.).
Separate from the `courses` table which holds individual programmes offered by
a specific college."""

import uuid

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from core.database import Base


class CourseCatalogue(Base):
    __tablename__ = "course_catalogue"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug = Column(String(200), nullable=False, unique=True, index=True)
    name = Column(String(200), nullable=False)          # "MBA"
    full_name = Column(String(500), nullable=False)     # "Master of Business Administration"
    level = Column(String(50), nullable=False)          # UG | PG | Diploma | Doctorate
    stream = Column(String(100), nullable=False, index=True)   # the first of `streams`
    streams = Column(JSONB, nullable=False, default=list)       # every category it sits under
    duration = Column(String(100), nullable=False)
    delivery = Column(String(10), nullable=False, default="offline", server_default="offline")  # offline | online | both
    modes = Column(JSONB, nullable=False, default=list)         # ["Full Time", "Online"]
    eligibility = Column(Text, nullable=True)
    average_fees = Column(String(100), nullable=True)
    exams_accepted = Column(JSONB, nullable=False, default=list)
    college_count = Column(Integer, nullable=False, default=0)
    # 1 is shown first in the Courses list and menu; empty comes after those that have one.
    priority = Column(Integer, nullable=True, index=True)
    about = Column(Text, nullable=True)
    # Slugs of the courses the colleges list counts as this one (MBA, PGDM, BBA). Kept two-way by the admin.
    similar_slugs = Column(JSONB, nullable=False, default=list, server_default="[]")
    # The square picture or logo at the top of the course's page: /images/... or /api/uploads/... Empty: the usual icon.
    image = Column(String(200), nullable=False, default="", server_default="")
    is_published = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())

    specialisations = relationship("Specialisation", back_populates="course", cascade="all, delete-orphan", lazy="select")
