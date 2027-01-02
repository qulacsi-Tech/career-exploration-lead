"""How a typed search term finds a college: by its name or city, by the short name an admin saved
(detail.shortName), or by the initials of its name, so "BIMS" finds Bengaluru Institute of Management Studies."""

import re

from sqlalchemy import func, or_
from sqlalchemy.sql.elements import ColumnElement

from models.college import College

# Little words an acronym leaves out: Indian Institute *of* Technology is IIT, not IIOT.
_SKIP = r"\m(of|and|the|for|in|at|de)\M"


def _initials(column) -> ColumnElement:
    """Upper-case first letter of every word: "K.R. Mangalam University" -> "KMU"."""
    text = func.regexp_replace(column, _SKIP, " ", "gi")
    text = func.regexp_replace(text, r"[^A-Za-z0-9\s]", "", "g")
    return func.upper(func.regexp_replace(func.btrim(text), r"(\w)\w*\s*", r"\1", "g"))


def looks_like_acronym(q: str) -> bool:
    """One word of 2 to 10 letters, such as BIMS, iit or XLRI."""
    return bool(re.fullmatch(r"[A-Za-z]{2,10}", q.strip()))


def college_matches(q: str, *, include_about: bool = False) -> ColumnElement:
    term = f"%{q.strip()}%"
    conditions = [
        College.name.ilike(term),
        College.city.ilike(term),
        College.detail["shortName"].astext.ilike(term),
    ]
    if include_about:
        conditions.append(College.about.ilike(term))
    if looks_like_acronym(q):
        # "BIM" and "BIMS" both find BIMS; a short name with its city ("BIMS Bengaluru") is matched above.
        conditions.append(_initials(College.name).like(f"{q.strip().upper()}%"))
    return or_(*conditions)
