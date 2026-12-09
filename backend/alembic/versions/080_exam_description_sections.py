"""an exam's description as sections of blocks

`description_sections`: the exam's description built in the admin with the same section editor as news (headings,
text, points, tables, steps, key facts, notes, quotes, pictures). Empty: the page shows the plain `description`,
which stays as the text for cards, search snippets and meta tags.

Revision ID: 080
Revises: 079
Create Date: 2026-12-09 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "080"
down_revision = "079"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "exams",
        sa.Column("description_sections", postgresql.JSONB(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("exams", "description_sections")
