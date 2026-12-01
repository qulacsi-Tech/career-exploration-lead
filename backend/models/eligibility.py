import uuid

from sqlalchemy import Column, DateTime, String, func
from sqlalchemy.dialects.postgresql import JSONB, UUID

from core.database import Base


class EligibilityCriterion(Base):
    """One reusable eligibility line, such as "10+2 with PCM, 50% marks", kept in a common pool (Catalogue >
    Eligibility). The course forms offer the pool as checkboxes instead of a text box, so the same line is not typed
    again for every college. A course stores the lines it picked, one per line of its `eligibility` text.

    `categories`: the categories (Engineering, Management...) it is offered under. Empty: offered for every course.
    """

    __tablename__ = "eligibility_criteria"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    text = Column(String(200), nullable=False, unique=True)
    categories = Column(JSONB, nullable=False, default=list, server_default="[]")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
