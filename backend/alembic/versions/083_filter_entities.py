"""numbered options for the colleges list's filters

`filter_entities`: one row per course, city, exam, ... a list can be narrowed by, with a number that stays. The
list's addresses carry that number, so renaming a word in an address never breaks the page.

Revision ID: 083
Revises: 082
Create Date: 2026-12-16 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "083"
down_revision = "082"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "filter_entities",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("type_code", sa.String(4), nullable=False),
        sa.Column("value", sa.String(300), nullable=False),
        sa.Column("label", sa.String(300), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.UniqueConstraint("type_code", "value", name="uq_filter_entity_type_value"),
    )
    op.create_index("ix_filter_entities_type_code", "filter_entities", ["type_code"])


def downgrade() -> None:
    op.drop_index("ix_filter_entities_type_code", table_name="filter_entities")
    op.drop_table("filter_entities")
