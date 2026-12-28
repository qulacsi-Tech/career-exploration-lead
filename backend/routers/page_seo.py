"""SEO set by hand for one page of the site, by its address.

The admin pastes a page's URL and gives it meta tags, structured data (JSON-LD) and tracking code. Everything is kept
in one SiteContent record, `seo.pages`, as path -> fields. The path "*" holds code for every page.
Code comes in two boxes, head and body; analytics goes in the head.
"""

import json

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field, field_validator
from pydantic import ValidationError as PydanticValidationError
from sqlalchemy import select

from core.dependencies import AdminPayload, DbSession
from core.exceptions import ValidationError
from models.site_content import SiteContent
from schemas.common import SuccessResponse

public_router = APIRouter(prefix="/page-seo", tags=["seo"])
router = APIRouter(prefix="/admin/page-seo", tags=["admin"])

KEY = "seo.pages"
ALL_PAGES = "*"


class PageSeo(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=500)
    keywords: str = Field(default="", max_length=500)
    canonical: str = Field(default="", max_length=300)
    ogTitle: str = Field(default="", max_length=200)
    ogDescription: str = Field(default="", max_length=500)
    ogImage: str = Field(default="", max_length=300)
    noindex: bool = False
    # JSON-LD: one object, or a list of them.
    schema_: str = Field(default="", max_length=20000, alias="schema")
    # Legacy: tracking code from before head and body were split. Read as head code; the admin clears it on save.
    code: str = Field(default="", max_length=20000)
    # Head code: everything for the page's <head>, analytics and tracking included.
    headCode: str = Field(default="", max_length=40000)
    # Body code: snippets for the start of <body>, such as a tag manager's <noscript>.
    bodyCode: str = Field(default="", max_length=20000)

    model_config = {"populate_by_name": True}

    @field_validator("title", "description", "keywords", "canonical", "ogTitle", "ogDescription", "ogImage", "code", "headCode", "bodyCode", "schema_")
    @classmethod
    def _trim(cls, value: str) -> str:
        return value.strip()

    @field_validator("canonical", "ogImage")
    @classmethod
    def _address(cls, value: str) -> str:
        if value and not value.startswith(("https://", "http://", "/")):
            raise ValueError("start with https:// or /")
        return value

    @field_validator("schema_")
    @classmethod
    def _json(cls, value: str) -> str:
        if not value:
            return value
        try:
            data = json.loads(value)
        except json.JSONDecodeError as exc:
            raise ValueError(f"not valid JSON (line {exc.lineno}: {exc.msg}). Paste the JSON only, without <script> tags") from exc
        if not isinstance(data, (dict, list)):
            raise ValueError("must be a JSON object or a list of them")
        return value


def _path(value: str) -> str:
    value = value.strip()
    if value == ALL_PAGES:
        return value
    if not value.startswith("/") or value.startswith("//") or any(c in value for c in "?# ") or len(value) > 300:
        raise ValidationError("path: a page address on this site, such as /exams")
    value = value.rstrip("/") or "/"
    if value == "/admin" or value.startswith("/admin/"):
        raise ValidationError("path: admin pages are not public, so they have no SEO")
    return value


async def _row(db):
    return (await db.execute(select(SiteContent).where(SiteContent.key == KEY))).scalar_one_or_none()


async def _pages(db) -> dict:
    row = await _row(db)
    return dict(row.data) if row and isinstance(row.data, dict) else {}


async def _save(db, pages: dict) -> None:
    row = await _row(db)
    if row is None:
        db.add(SiteContent(key=KEY, data=pages))
    else:
        row.data = pages
    await db.commit()


@public_router.get("", response_model=SuccessResponse[dict])
async def public_page_seo(db: DbSession):
    return SuccessResponse[dict](data=await _pages(db))


@router.get("", response_model=SuccessResponse[dict])
async def admin_page_seo(_admin: AdminPayload, db: DbSession):
    return SuccessResponse[dict](data=await _pages(db))


@router.put("", response_model=SuccessResponse[dict])
async def admin_put_page_seo(body: dict, _admin: AdminPayload, db: DbSession, path: str = Query(max_length=300)):
    path = _path(path)
    try:
        value = PageSeo.model_validate(body).model_dump(by_alias=True)
    except PydanticValidationError as exc:
        first = exc.errors()[0]
        field = ".".join(str(p) for p in first["loc"]).rstrip("_")
        raise ValidationError(f"{field}: {first['msg']}") from exc
    pages = await _pages(db)
    # Nothing filled in: the page goes back to its own tags.
    if any(value.values()):
        pages[path] = value
    else:
        pages.pop(path, None)
    await _save(db, pages)
    return SuccessResponse[dict](data=pages)


@router.delete("", response_model=SuccessResponse[dict])
async def admin_delete_page_seo(_admin: AdminPayload, db: DbSession, path: str = Query(max_length=300)):
    pages = await _pages(db)
    pages.pop(_path(path), None)
    await _save(db, pages)
    return SuccessResponse[dict](data=pages)
