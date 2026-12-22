"""course order per college, editor sections for eligibility and syllabus, previous years' papers

Revision ID: 085
Revises: 084
Create Date: 2026-12-22 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "085"
down_revision = "084"
branch_labels = None
depends_on = None

EXAM_LISTS = ("eligibility_sections", "syllabus_sections", "papers")


def upgrade() -> None:
    op.add_column("courses", sa.Column("position", sa.Integer(), nullable=False, server_default="0"))
    for name in EXAM_LISTS:
        op.add_column("exams", sa.Column(name, JSONB(), nullable=False, server_default="[]"))


def downgrade() -> None:
    op.drop_column("courses", "position")
    for name in EXAM_LISTS:
        op.drop_column("exams", name)
