"""a common pool of eligibility lines

`eligibility_criteria`: reusable eligibility lines (Catalogue > Eligibility), each optionally limited to some
categories. The course forms offer them as checkboxes. A course keeps the lines it picked one per line of its
`eligibility` text, which becomes Text because several lines can be longer than the old 300 characters.

The pool starts from the eligibility already typed on the courses (each distinct value up to 200 characters), so the
lines in use are there to pick from straight away.

Revision ID: 079
Revises: 078
Create Date: 2026-12-02 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "079"
down_revision = "078"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "eligibility_criteria",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("text", sa.String(200), nullable=False, unique=True),
        sa.Column("categories", JSONB(), nullable=False, server_default="[]"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.alter_column("courses", "eligibility", type_=sa.Text(), existing_type=sa.String(300), existing_nullable=False)
    # Seed from what is already typed: one pool line per distinct value (spacing tidied), case-insensitively unique.
    op.execute(
        """
        INSERT INTO eligibility_criteria (id, text, categories, created_at)
        SELECT gen_random_uuid(), t.text, '[]'::jsonb, now()
        FROM (
            SELECT DISTINCT ON (lower(v)) v AS text
            FROM (SELECT regexp_replace(trim(eligibility), '\\s+', ' ', 'g') AS v FROM courses) s
            WHERE v <> '' AND length(v) <= 200
            ORDER BY lower(v), v
        ) t
        """
    )


def downgrade() -> None:
    op.drop_table("eligibility_criteria")
    op.execute("UPDATE courses SET eligibility = left(eligibility, 300)")
    op.alter_column("courses", "eligibility", type_=sa.String(300), existing_type=sa.Text(), existing_nullable=False)
