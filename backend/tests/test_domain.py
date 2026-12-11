from decimal import Decimal
from typing import NamedTuple

from app.domain.exposure import classify_parts, exposure_usd, is_sole_source, toy_status, toy_statuses


class Row(NamedTuple):
    toy_id: str
    part_id: str
    supplier_id: str
    source_count: int
    quantity: int = 1


def test_part_with_every_source_flagged_is_affected():
    rows = [Row("T1", "P1", "SUP-A", 1), Row("T1", "P2", "SUP-A", 2), Row("T1", "P2", "SUP-B", 2)]
    assert classify_parts(rows) == {("T1", "P1"): "affected", ("T1", "P2"): "affected"}


def test_part_with_a_clean_second_source_is_only_at_risk():
    # P2 has two sources and only one is flagged.
    assert classify_parts([Row("T1", "P2", "SUP-A", 2)]) == {("T1", "P2"): "at_risk"}


def test_same_part_is_classified_per_toy():
    rows = [Row("T1", "P2", "SUP-A", 2), Row("T2", "P2", "SUP-A", 2), Row("T2", "P2", "SUP-B", 2)]
    assert classify_parts(rows) == {("T1", "P2"): "at_risk", ("T2", "P2"): "affected"}


def test_toy_takes_its_worst_part():
    assert toy_status(["at_risk", "affected", "at_risk"]) == "affected"
    assert toy_status(["at_risk"]) == "at_risk"
    assert toy_status([]) == "clear"
    parts = {("T1", "P1"): "at_risk", ("T1", "P2"): "affected", ("T2", "P3"): "at_risk"}
    assert toy_statuses(parts) == {"T1": "affected", "T2": "at_risk"}


def test_exposure_is_exact_money():
    # float maths would drift
    assert exposure_usd(Decimal("12.27"), 860_078) == Decimal("10553157.06")
    assert is_sole_source(Row("T1", "P1", "SUP-A", 1)) and not is_sole_source(Row("T1", "P2", "SUP-A", 2))
