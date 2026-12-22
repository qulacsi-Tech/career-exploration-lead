"""similar courses: courses the college list treats as the same (MBA, PGDM, BBA)

Revision ID: 087
Revises: 086
Create Date: 2026-12-22 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "087"
down_revision = "086"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("course_catalogue", sa.Column("similar_slugs", JSONB(), nullable=False, server_default="[]"))


def downgrade() -> None:
    op.drop_column("course_catalogue", "similar_slugs")
