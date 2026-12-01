"""Delhi and Mumbai as one city each

Like Bengaluru (077): the city list now has "Delhi" in place of Delhi's eleven districts, and "Mumbai" in place of
Mumbai City and Mumbai Suburban. Records already saved with the old names (or "New Delhi", "Bombay") are moved to
the single name, so they stay in the list and in the same city filter as new ones. "Delhi NCR" is left as it is:
it also covers Noida, Gurugram and the rest of the region, so it is not the same place.

Revision ID: 078
Revises: 077
Create Date: 2026-12-02 00:00:00.000000
"""

from alembic import op

revision = "078"
down_revision = "077"
branch_labels = None
depends_on = None

DELHI = (
    "('central delhi', 'east delhi', 'new delhi', 'north delhi', 'north east delhi', 'north west delhi', "
    "'shahdara', 'south delhi', 'south east delhi', 'south west delhi', 'west delhi')"
)
MUMBAI = "('mumbai city', 'mumbai suburban', 'bombay')"

COLUMNS = (("colleges", "city"), ("locations", "district"), ("users", "city"), ("leads", "city"))


def upgrade() -> None:
    for table, column in COLUMNS:
        op.execute(f"UPDATE {table} SET {column} = 'Delhi' WHERE lower(trim({column})) IN {DELHI}")
        op.execute(f"UPDATE {table} SET {column} = 'Mumbai' WHERE lower(trim({column})) IN {MUMBAI}")


def downgrade() -> None:
    # Which district each record came from is not kept, so there is nothing to go back to.
    pass
