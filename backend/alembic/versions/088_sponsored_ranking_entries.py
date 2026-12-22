"""ranking entries without a rank (sponsored colleges), with a priority

Revision ID: 088
Revises: 087
Create Date: 2026-12-22 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "088"
down_revision = "087"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("ranking_entries", "rank", existing_type=sa.Integer(), nullable=True)
    op.add_column("ranking_entries", sa.Column("priority", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("ranking_entries", "priority")
    # A sponsored entry has no rank to fall back on, so it goes with the downgrade.
    op.execute("DELETE FROM ranking_entries WHERE rank IS NULL")
    op.alter_column("ranking_entries", "rank", existing_type=sa.Integer(), nullable=False)
