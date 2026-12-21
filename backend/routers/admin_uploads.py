"""Admin image upload. ADMIN role required.

Images are written to settings.UPLOAD_DIR and served read-only from
/api/uploads (mounted in main.py). Only the relative path is returned and
stored, so moving the files to another disk or host never breaks saved pages.

The file is decoded with Pillow rather than trusted by its name or declared
type, and re-saved under a random name, so a renamed script or a mislabelled
file is refused.
"""

import io
import uuid
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, Form, UploadFile
from PIL import Image, UnidentifiedImageError

from core.config import settings
from core.dependencies import AdminPayload
from core.exceptions import ValidationError
from schemas.common import SuccessResponse

router = APIRouter(prefix="/admin/uploads", tags=["admin"])

MAX_BYTES = 4 * 1024 * 1024  # Vercel caps a request body at 4.5 MB, so stay under it.
FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
# Figures in practice questions may also be animated. The bytes are stored as uploaded, so
# the animation survives. SVG is not accepted: it can carry script.
PRACTICE_FORMATS = {**FORMATS, "GIF": "gif"}

# Minimum size per slot, as (width, height). Smaller images look blurry when
# stretched to the slot. The admin screen shows the same numbers.
MIN_SIZE = {
    "hero": (1600, 500),
    "banner": (800, 270),
    "location": (800, 660),
    "college": (800, 520),
    "exam": (800, 520),
    # Diagrams and option pictures can be small.
    "practice": (40, 40),
    "program": (800, 520),
    "article": (800, 360),
    # A picture inside an article. It may be small (a headshot, a diagram).
    "article_figure": (200, 200),
    # The picture across the top of a story's own page, when it differs from the card's.
    "article_page": (800, 360),
    # The square picture or logo at the top of an exam's page, about 96 px across.
    "exam_page": (200, 200),
    # The square picture or logo at the top of a course's page.
    "course_page": (200, 200),
    "logo": (120, 120),
    # The site logo in the header and footer: wide, so a small one would blur.
    "site_logo": (240, 60),
    # A company logo for the recruiters strip. Small marks are fine.
    "recruiter_logo": (60, 30),
    "gallery": (800, 450),
    # The wide banner at the top of a college's Rankings tab.
    "ranking_banner": (1200, 300),
    # A small picture of an award (trophy, certificate or badge), shown about 96 by 72 px.
    "award": (300, 225),
    # A faculty member, shown as a circle about 56 px across (larger on their card).
    "faculty_photo": (200, 200),
    # The picture shown when an exam page is shared (Open Graph), ideally 1200 x 630.
    "og": (600, 315),
    # A banner or picture sent with a message to subscribers, shown up to the width of a chat bubble.
    "message": (300, 150),
}


# The pictures of the college editor. For these the minimum is advice: a smaller picture is stored, and the answer
# carries a warning the editor shows, so a college is never stuck without a photo it has.
SOFT_MINIMUM = {"college", "logo", "gallery", "ranking_banner", "award", "faculty_photo", "recruiter_logo"}


@router.post("", response_model=SuccessResponse[dict], status_code=201)
async def upload_image(
    _admin: AdminPayload,
    kind: Literal["hero", "banner", "location", "college", "exam", "practice", "program", "article", "article_figure", "article_page", "exam_page", "course_page", "logo", "site_logo", "recruiter_logo", "gallery", "ranking_banner", "award", "faculty_photo", "og", "message"] = Form(...),
    file: UploadFile = File(...),
):
    raw = await file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValidationError("Image is larger than 4 MB. Compress it and try again.")
    if not raw:
        raise ValidationError("The file is empty.")

    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw)) as img:
            fmt, width, height = img.format, img.width, img.height
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ValidationError("That file is not a valid image. Use JPG, PNG, WebP or (for practice questions) GIF.")

    allowed = PRACTICE_FORMATS if kind == "practice" else FORMATS
    if fmt not in allowed:
        raise ValidationError("Use a JPG, PNG, WebP or GIF image." if kind == "practice" else "Use a JPG, PNG or WebP image.")

    min_w, min_h = MIN_SIZE[kind]
    warning = ""
    if width < min_w or height < min_h:
        if kind not in SOFT_MINIMUM:
            raise ValidationError(
                f"Image is {width} × {height} px. The minimum is {min_w} × {min_h} px."
            )
        warning = f"This picture is {width} × {height} px, smaller than the recommended {min_w} × {min_h} px, so it may look blurry."

    folder = Path(settings.UPLOAD_DIR)
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{kind}-{uuid.uuid4().hex}.{allowed[fmt]}"
    (folder / name).write_bytes(raw)

    return SuccessResponse[dict](
        data={"url": f"/api/uploads/{name}", "width": width, "height": height, **({"warning": warning} if warning else {})}
    )


BROCHURE_MAX_BYTES = 4 * 1024 * 1024


@router.post("/paper", response_model=SuccessResponse[dict], status_code=201)
async def upload_paper(_admin: AdminPayload, file: UploadFile = File(...)):
    """A previous year's question paper or answer sheet, as a PDF."""
    raw = await file.read(BROCHURE_MAX_BYTES + 1)
    if len(raw) > BROCHURE_MAX_BYTES:
        raise ValidationError("The PDF is larger than 4 MB. Compress it and try again.")
    if not raw.lstrip()[:5] == b"%PDF-":
        raise ValidationError("That file is not a PDF.")
    folder = Path(settings.UPLOAD_DIR)
    folder.mkdir(parents=True, exist_ok=True)
    name = f"paper-{uuid.uuid4().hex}.pdf"
    (folder / name).write_bytes(raw)
    return SuccessResponse[dict](data={"url": f"/api/uploads/{name}", "size": len(raw)})


@router.post("/brochure", response_model=SuccessResponse[dict], status_code=201)
async def upload_brochure(_admin: AdminPayload, file: UploadFile = File(...)):
    """A college's brochure: a PDF. Stored under a random name; the path goes into the college's page record.

    The bytes must start with the PDF signature, so a renamed image or script is refused. Visitors reach the file
    through the Brochure button, which asks them to sign in first.
    """
    raw = await file.read(BROCHURE_MAX_BYTES + 1)
    if len(raw) > BROCHURE_MAX_BYTES:
        raise ValidationError("The brochure is larger than 4 MB. Compress the PDF and try again.")
    if not raw:
        raise ValidationError("The file is empty.")
    if not raw.lstrip()[:5] == b"%PDF-":
        raise ValidationError("That file is not a PDF. Upload the brochure as a .pdf file.")

    folder = Path(settings.UPLOAD_DIR)
    folder.mkdir(parents=True, exist_ok=True)
    name = f"brochure-{uuid.uuid4().hex}.pdf"
    (folder / name).write_bytes(raw)
    return SuccessResponse[dict](data={"url": f"/api/uploads/{name}", "size": len(raw)})
