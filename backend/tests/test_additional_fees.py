"""Additional charges on a college's Fees tab (hostel, mess, transport): what the admin can store."""

import pytest
from pydantic import ValidationError

from schemas.college_detail import CollegeDetail


def detail(*fees: dict) -> CollegeDetail:
    return CollegeDetail.model_validate({"additionalFees": list(fees)})


def test_a_charge_is_kept_tidied():
    d = detail({"label": "  Hostel  ", "amount": "₹1.2L", "period": "per year", "note": " Twin  sharing ", "optional": True})
    fee = d.additionalFees[0]
    assert (fee.label, fee.amount, fee.period, fee.note, fee.optional) == ("Hostel", "₹1.2L", "per year", "Twin sharing", True)


def test_defaults_to_a_yearly_charge_every_student_pays():
    fee = detail({"label": "Mess", "amount": "₹45K"}).additionalFees[0]
    assert fee.period == "per year" and fee.optional is False and fee.note == ""


@pytest.mark.parametrize("amount", ["45000", "₹45", "Rs 45K", "₹-5K", ""])
def test_the_amount_is_a_figure_in_k_l_or_cr(amount):
    with pytest.raises(ValidationError):
        detail({"label": "Mess", "amount": amount})


def test_an_unknown_period_is_refused():
    with pytest.raises(ValidationError):
        detail({"label": "Mess", "amount": "₹45K", "period": "weekly"})


def test_the_same_charge_twice_is_refused():
    with pytest.raises(ValidationError):
        detail({"label": "Hostel", "amount": "₹85K"}, {"label": "hostel", "amount": "₹90K"})


def test_older_records_without_charges_still_load():
    assert CollegeDetail.model_validate({}).additionalFees == []
