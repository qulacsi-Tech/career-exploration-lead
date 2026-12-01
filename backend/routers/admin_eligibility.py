"""The common pool of eligibility lines (Catalogue > Eligibility).

The course forms (the college editor's Courses & Fees, a course's colleges, a course's own info) offer these as
checkboxes, so a line such as "10+2 with PCM, 50% marks" is written once and picked everywhere. A course keeps the
lines it picked one per line of its eligibility text; a line typed on a course and not in the pool stays on that
course as it is.

Renaming a line here renames it on every course that picked it. Deleting one only takes it out of the pool: courses
that picked it keep it.
"""

import uuid
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select

from core.dependencies import AdminPayload, DbSession
from core.exceptions import ConflictError, NotFoundError, ValidationError
from models.course import Course
from models.course_catalogue import CourseCatalogue
from models.eligibility import EligibilityCriterion
from schemas.common import SuccessResponse

router = APIRouter(prefix="/admin/eligibility", tags=["admin"])

MAX_TEXT = 200


def tidy(text: str) -> str:
    return " ".join((text or "").split())


def lines_of(value: Optional[str]) -> list[str]:
    """A course's eligibility as its separate lines (the picked pool lines and anything typed)."""
    return [tidy(line) for line in (value or "").splitlines() if tidy(line)]


def _out(item: EligibilityCriterion, used: int = 0) -> dict:
    return {"id": str(item.id), "text": item.text, "categories": list(item.categories or []), "usedBy": used}


def _text(value: str) -> str:
    value = tidy(value)
    if len(value) < 2:
        raise ValueError("Write the eligibility line.")
    if len(value) > MAX_TEXT:
        raise ValueError(f"Keep a line to {MAX_TEXT} characters.")
    return value


def _categories(value: list[str]) -> list[str]:
    return list(dict.fromkeys(tidy(c) for c in value if tidy(c)))


async def pool(db) -> list[dict]:
    """The pool for the course forms: every line with the categories it is offered under, A to Z."""
    rows = (await db.execute(select(EligibilityCriterion).order_by(EligibilityCriterion.text))).scalars().all()
    return [{"text": r.text, "categories": list(r.categories or [])} for r in rows]


async def _taken(db, text: str, exclude: Optional[uuid.UUID] = None) -> Optional[EligibilityCriterion]:
    rows = (await db.execute(select(EligibilityCriterion))).scalars().all()
    return next((r for r in rows if r.text.lower() == text.lower() and r.id != exclude), None)


@router.get("", response_model=SuccessResponse[list])
async def list_pool(_admin: AdminPayload, db: DbSession):
    """Every line, with how many course rows picked it."""
    rows = (await db.execute(select(EligibilityCriterion).order_by(EligibilityCriterion.text))).scalars().all()
    used: dict[str, int] = {}
    for (value,) in (await db.execute(select(Course.eligibility).where(Course.eligibility != ""))).all():
        for line in {line.lower() for line in lines_of(value)}:
            used[line] = used.get(line, 0) + 1
    return SuccessResponse[list](data=[_out(r, used.get(r.text.lower(), 0)) for r in rows])


class CreateBody(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=50)
    categories: list[str] = Field(default_factory=list, max_length=30)
    model_config = ConfigDict(extra="forbid")

    _t = field_validator("texts")(lambda v: list(dict.fromkeys(_text(t) for t in v)))
    _c = field_validator("categories")(_categories)


@router.post("", response_model=SuccessResponse[dict], status_code=201)
async def add_lines(data: CreateBody, _admin: AdminPayload, db: DbSession):
    """Adds lines to the pool. A line already there (case and spacing aside) is not added twice: it is returned as it is."""
    existing = {r.text.lower(): r for r in (await db.execute(select(EligibilityCriterion))).scalars().all()}
    created, kept = [], []
    for text in data.texts:
        if text.lower() in existing:
            kept.append(existing[text.lower()])
            continue
        item = EligibilityCriterion(id=uuid.uuid4(), text=text, categories=data.categories)
        db.add(item)
        existing[text.lower()] = item
        created.append(item)
    await db.commit()
    return SuccessResponse[dict](
        data={
            "items": [_out(i) for i in [*created, *kept]],
            "message": f"{len(created)} added" + (f", {len(kept)} already in the list" if kept else "") + ".",
        }
    )


class UpdateBody(BaseModel):
    text: Optional[str] = None
    categories: Optional[list[str]] = Field(default=None, max_length=30)
    model_config = ConfigDict(extra="forbid")

    @field_validator("text")
    @classmethod
    def _t(cls, v: Optional[str]) -> Optional[str]:
        return None if v is None else _text(v)

    @field_validator("categories")
    @classmethod
    def _c(cls, v: Optional[list[str]]) -> Optional[list[str]]:
        return None if v is None else _categories(v)


def _rename_in(value: Optional[str], old: str, new: str) -> Optional[str]:
    """`value` with the line `old` (case and spacing aside) replaced by `new`, or None when it is not there."""
    lines = lines_of(value)
    if not any(line.lower() == old.lower() for line in lines):
        return None
    return "\n".join(dict.fromkeys(new if line.lower() == old.lower() else line for line in lines))


@router.patch("/{item_id}", response_model=SuccessResponse[dict])
async def update_line(item_id: str, data: UpdateBody, _admin: AdminPayload, db: DbSession):
    """Changes a line's words or categories. New words replace the old on every course that picked the line."""
    try:
        item = await db.get(EligibilityCriterion, uuid.UUID(item_id))
    except ValueError:
        item = None
    if item is None:
        raise NotFoundError("Eligibility line")
    renamed = 0
    if data.text is not None and data.text != item.text:
        if await _taken(db, data.text, exclude=item.id):
            raise ConflictError("ELIGIBILITY_TAKEN", f"'{data.text}' is already in the list.")
        old = item.text
        for model in (Course, CourseCatalogue):
            for row in (await db.execute(select(model).where(model.eligibility.is_not(None), model.eligibility != ""))).scalars().all():
                changed = _rename_in(row.eligibility, old, data.text)
                if changed is not None:
                    row.eligibility = changed
                    renamed += 1
        item.text = data.text
    if data.categories is not None:
        item.categories = data.categories
    await db.commit()
    return SuccessResponse[dict](data={"message": "Saved." + (f" Updated on {renamed} course {'entry' if renamed == 1 else 'entries'}." if renamed else "")})


class DeleteBody(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=500)
    model_config = ConfigDict(extra="forbid")


@router.post("/delete", response_model=SuccessResponse[dict])
async def delete_lines(data: DeleteBody, _admin: AdminPayload, db: DbSession):
    """Takes lines out of the pool. Courses that picked them keep them as they are."""
    try:
        ids = [uuid.UUID(i) for i in data.ids]
    except ValueError:
        raise ValidationError("ids: not valid ids.")
    rows = (await db.execute(select(EligibilityCriterion).where(EligibilityCriterion.id.in_(ids)))).scalars().all()
    for row in rows:
        await db.delete(row)
    await db.commit()
    return SuccessResponse[dict](data={"message": f"{len(rows)} removed from the list.", "deleted": len(rows)})
