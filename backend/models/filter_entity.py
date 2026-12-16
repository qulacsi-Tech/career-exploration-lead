from sqlalchemy import Boolean, Column, Integer, String, UniqueConstraint, text

from core.database import Base


class FilterEntity(Base):
    """One option of a colleges-list filter (a course, a city, an exam...) with a number that never changes.

    The list's addresses end every segment with the type code and this id (`mba-colleges-c3`, `pune-ct12`), and
    only the id is read back, so the words in front can change without breaking a page. A row stays when its value
    leaves the directory (`is_active` false), so an id is never given to a different option.
    """

    __tablename__ = "filter_entities"
    __table_args__ = (UniqueConstraint("type_code", "value", name="uq_filter_entity_type_value"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    # c course, sm stream, sp specialisation, ct city, ex exam, tc ownership, pm mode, ag ranking list,
    # ap approval, lv level, cr credential.
    type_code = Column(String(4), nullable=False, index=True)
    # What the list's filter is given ("MBA", "Pune", a ranking list's slug).
    value = Column(String(300), nullable=False)
    # What a reader sees ("MBA", "Pune", "NIRF Management 2026").
    label = Column(String(300), nullable=False)
    is_active = Column(Boolean, nullable=False, server_default=text("true"))
