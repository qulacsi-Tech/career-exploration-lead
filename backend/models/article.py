import uuid

from sqlalchemy import Boolean, Column, Date, DateTime, Integer, Sequence, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID

from core.database import Base


class Article(Base):
    __tablename__ = "articles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug = Column(String(200), nullable=False, unique=True, index=True)
    # The short number in the page's address (/x/<public_id>-<slug>). The UUID stays the key.
    public_id = Column(Integer, Sequence("articles_public_id_seq"), nullable=False, unique=True, index=True)
    title = Column(String(500), nullable=False)
    excerpt = Column(Text, nullable=False)
    body = Column(Text, nullable=True)
    author = Column(String(200), nullable=True, default="Editorial Desk")
    category = Column(String(100), nullable=True)
    read_minutes = Column(Integer, nullable=True, default=5)
    # comma-separated college slugs related to this article
    related_college_slugs = Column(Text, nullable=True, default="")
    # Picture: /images/... (shipped) or /api/uploads/... (uploaded in the admin). Empty: none.
    image = Column(String(200), nullable=False, default="", server_default="")
    # The picture across the top of the story's own page. Empty: the page uses `image`, the card's picture.
    detail_image = Column(String(200), nullable=False, default="", server_default="")
    # The article page, as sections of blocks (see schemas/article.py). Empty: the page shows `body`.
    sections = Column(JSONB, nullable=False, default=list, server_default="[]")
    published_at = Column(Date, nullable=False, index=True)
    is_published = Column(Boolean, nullable=False, default=True, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
