"""a picture for the detail page, apart from the listing card's

`articles.detail_image`: the picture across the top of the story's own page. `exams.page_image`: the picture at the
top of the exam's page. Empty: the page uses the card picture (`image`), as before.

Revision ID: 081
Revises: 080
Create Date: 2026-12-09 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "081"
down_revision = "080"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("detail_image", sa.String(200), nullable=False, server_default=""))
    op.add_column("exams", sa.Column("page_image", sa.String(200), nullable=False, server_default=""))


def downgrade() -> None:
    op.drop_column("exams", "page_image")
    op.drop_column("articles", "detail_image")
