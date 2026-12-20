"""a starting number of students for an exam's practice tests

`exams.virtual_students`: set in the admin and added to the real number of students wherever the practice tests show
a count. 0: the real number alone.

Revision ID: 084
Revises: 083
Create Date: 2026-12-20 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "084"
down_revision = "083"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("exams", sa.Column("virtual_students", sa.Integer(), nullable=False, server_default="0"))


def downgrade() -> None:
    op.drop_column("exams", "virtual_students")
