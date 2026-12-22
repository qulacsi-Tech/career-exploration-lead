import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from core.database import Base


class Course(Base):
    __tablename__ = "courses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    college_id = Column(
        UUID(as_uuid=True), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name = Column(String(200), nullable=False)
    # From the Specialisations list; empty when the programme has none.
    specialisation = Column(String(200), nullable=False, default="", server_default="")
    duration = Column(String(100), nullable=False)
    mode = Column(String(100), nullable=False)
    fees = Column(String(200), nullable=False)
    exams = Column(JSONB, nullable=False, default=list)
    # One line per requirement: the lines picked from the eligibility pool (models/eligibility.py) and any typed here.
    eligibility = Column(Text, nullable=False, default="", server_default="")
    seats = Column(Integer, nullable=True)
    # Also taught online, with its own length and fees. Empty when it is not.
    online_offered = Column(Boolean, nullable=False, default=False, server_default="false")
    online_enabled = Column(Boolean, nullable=False, default=True, server_default="true")
    online_duration = Column(String(100), nullable=False, default="", server_default="")
    online_fees = Column(String(200), nullable=False, default="", server_default="")
    # An R&D or certificate programme this course (or specialisation) holds, and its name. Highlighted on the Courses tab.
    certificate_offered = Column(Boolean, nullable=False, default=False, server_default="false")
    certificate_name = Column(String(200), nullable=False, default="", server_default="")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Its place in the college's own order, set in the college editor. 0 for every row: the order they were added.
    position = Column(Integer, nullable=False, default=0, server_default="0")

    college = relationship("College", back_populates="courses")
