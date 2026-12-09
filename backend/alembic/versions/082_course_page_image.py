"""a picture for a course's page

`course_catalogue.image`: the square picture or logo at the top of the course's page (/courses/<slug>). Empty: the
page shows its usual icon.

Revision ID: 082
Revises: 081
Create Date: 2026-12-09 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "082"
down_revision = "081"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("course_catalogue", sa.Column("image", sa.String(200), nullable=False, server_default=""))


def downgrade() -> None:
    op.drop_column("course_catalogue", "image")
