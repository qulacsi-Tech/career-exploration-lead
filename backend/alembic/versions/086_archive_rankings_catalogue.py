"""archive for ranking lists, specialisations and categories

Courses already have `is_published`, which is what archiving them uses.

Revision ID: 086
Revises: 085
Create Date: 2026-12-22 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "086"
down_revision = "085"
branch_labels = None
depends_on = None

TABLES = ("ranking_lists", "specialisations", "home_fields")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("archived", sa.Boolean(), nullable=False, server_default="false"))


def downgrade() -> None:
    for table in TABLES:
        op.drop_column(table, "archived")
