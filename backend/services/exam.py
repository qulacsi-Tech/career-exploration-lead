import math
from typing import List, Optional, Tuple

from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import NotFoundError
from core.exam_rules import data_issues
from models.exam import Exam
from repositories.exam import ExamRepository
from schemas.common import Meta
from schemas.exam import ExamSchema


def _to_schema(exam: Exam) -> ExamSchema:
    return ExamSchema(
        publicId=exam.public_id or 0,
        slug=exam.slug,
        name=exam.name,
        shortName=exam.short_name or "",
        conductingBody=exam.conducting_body,
        level=exam.level.value if hasattr(exam.level, "value") else str(exam.level),
        description=exam.description,
        descriptionSections=list(exam.description_sections or []),
        registrationCloses=exam.registration_closes,
        examDate=exam.exam_date,
        mode=exam.mode,
        frequency=exam.frequency,
        applicationFee=exam.application_fee,
        officialSite=exam.official_site,
        durationMinutes=exam.duration_minutes,
        sections=exam.sections,
        stream=exam.stream or "",
        eligibility=exam.eligibility or "",
        syllabus=exam.syllabus or "",
        faqs=[f for f in (exam.faqs or []) if f.get("question") and f.get("answer")],
        contentSections=list(exam.content_sections or []),
        eligibilitySections=list(exam.eligibility_sections or []),
        syllabusSections=list(exam.syllabus_sections or []),
        papers=[
            {"id": x["id"], "year": x["year"], "slot": x.get("slot", ""), "hasPaper": bool(x.get("paperUrl")), "hasAnswer": bool(x.get("answerUrl"))}
            for x in sorted(exam.papers or [], key=lambda x: (-x["year"], x.get("slot", "")))
        ],
        pageText=dict(exam.page_text or {}),
        collegePriority=dict(exam.college_priority or {}),
        image=exam.image or "",
        pageImage=exam.page_image or "",
        statusLabel=exam.status_label or "",
        listingPriority=exam.listing_priority,
        seo=dict(exam.seo or {}),
        archived=bool(exam.archived),
        dataIssues=data_issues(exam.registration_closes, exam.exam_date, exam.application_fee),
    )


class ExamService:
    def __init__(self, db: AsyncSession):
        self.repo = ExamRepository(db)

    async def list_exams(
        self,
        page: int = 1,
        limit: int = 20,
        stream: Optional[str] = None,
        level: Optional[str] = None,
        featured: Optional[bool] = None,
        q: Optional[str] = None,
    ) -> Tuple[List[ExamSchema], Meta]:
        exams, total = await self.repo.list(page=page, limit=limit, stream=stream, level=level, featured=featured, q=q)
        pages = math.ceil(total / limit) if limit else 1
        return [_to_schema(e) for e in exams], Meta(total=total, page=page, limit=limit, pages=pages)

    async def list_all(self) -> List[ExamSchema]:
        return [_to_schema(e) for e in await self.repo.list_all()]

    async def get_exam(self, slug: str) -> ExamSchema:
        exam = await self.repo.get_by_slug(slug)
        if not exam:
            raise NotFoundError("Exam")
        return _to_schema(exam)

    async def get_by_slugs(self, slugs: List[str]) -> List[ExamSchema]:
        """Exams for the given slugs, in that order. Unknown slugs are skipped."""
        from sqlalchemy import select
        from models.exam import Exam

        if not slugs:
            return []
        rows = (await self.repo.db.execute(select(Exam).where(Exam.slug.in_(slugs), Exam.archived == False))).scalars().all()
        by_slug = {e.slug: e for e in rows}
        return [_to_schema(by_slug[s]) for s in slugs if s in by_slug]

    async def get_featured(self, limit: int = 6) -> List[ExamSchema]:
        exams = await self.repo.get_featured(limit=limit)
        return [_to_schema(e) for e in exams]
