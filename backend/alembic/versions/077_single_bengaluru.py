"""Bengaluru as one city

The city list now has "Bengaluru" in place of the Bengaluru Urban and Bengaluru Rural districts, so a college in
Bangalore is filed under one city. Records already saved with the old names (or "Bangalore") are moved to it, so
they stay in the list and in the same city filter as new ones.

Revision ID: 077
Revises: 076
Create Date: 2026-12-02 00:00:00.000000
"""

from alembic import op

revision = "077"
down_revision = "076"
branch_labels = None
depends_on = None

OLD = "('bengaluru urban', 'bengaluru rural', 'bangalore', 'bangalore urban', 'bangalore rural')"


def upgrade() -> None:
    op.execute(f"UPDATE colleges SET city = 'Bengaluru' WHERE lower(trim(city)) IN {OLD}")
    op.execute(f"UPDATE locations SET district = 'Bengaluru' WHERE lower(trim(district)) IN {OLD}")
    op.execute(f"UPDATE users SET city = 'Bengaluru' WHERE lower(trim(city)) IN {OLD}")
    op.execute(f"UPDATE leads SET city = 'Bengaluru' WHERE lower(trim(city)) IN {OLD}")


def downgrade() -> None:
    # Which of the two districts each record came from is not kept, so there is nothing to go back to.
    pass
