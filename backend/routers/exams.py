from typing import Optional

from fastapi import APIRouter, Query
from sqlalchemy import select

from core.dependencies import CurrentUserId, DbSession
from core.exceptions import NotFoundError
from models.exam import Exam
from schemas.common import ListResponse, SuccessResponse
from schemas.exam import ExamSchema
from services.exam import ExamService

router = APIRouter(prefix="/exams", tags=["exams"])


@router.get("", response_model=ListResponse[ExamSchema])
async def list_exams(
    db: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    stream: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    featured: Optional[bool] = Query(None),
    q: Optional[str] = Query(None),
):
    svc = ExamService(db)
    exams, meta = await svc.list_exams(
        page=page, limit=limit, stream=stream, level=level, featured=featured, q=q
    )
    return ListResponse[ExamSchema](data=exams, meta=meta)


@router.get("/{slug}", response_model=SuccessResponse[ExamSchema])
async def get_exam(slug: str, db: DbSession):
    svc = ExamService(db)
    exam = await svc.get_exam(slug)
    return SuccessResponse[ExamSchema](data=exam)


@router.get("/{slug}/papers/{paper_id}/{kind}", response_model=SuccessResponse[dict])
async def get_paper_file(slug: str, paper_id: str, kind: str, db: DbSession, _user: CurrentUserId):
    """Where a previous paper's PDF is. For signed-in students only: the public exam never carries the address."""
    papers = (await db.execute(select(Exam.papers).where(Exam.slug == slug, Exam.archived.isnot(True)))).scalar_one_or_none()
    paper = next((x for x in papers or [] if x.get("id") == paper_id), None)
    url = (paper or {}).get({"paper": "paperUrl", "answers": "answerUrl"}.get(kind, ""))
    if not url:
        raise NotFoundError("Question paper")
    return SuccessResponse[dict](data={"url": url})
