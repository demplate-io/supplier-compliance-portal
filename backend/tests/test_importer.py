from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import func, select

from app.importer.load_csv import BadData, import_all
from app.models import BomLine, Factory, SupplyPath, Toy


def test_import_report_matches_the_data_notes(import_report):
    assert import_report.counts == {
        "finishers": 8,
        "suppliers": 49,
        "factories": 186,
        "parts": 400,
        "part_sources": 422,
        "toys": 305,
        "bom_lines": 10_648,
        "users": 9,
        "supply_paths": 11_238,
    }
    assert len(import_report.dual_sourced_parts) == 22
    assert import_report.shared_toys == ["TOY-0028", "TOY-0036", "TOY-0092", "TOY-0108", "TOY-0270"]
    assert len(import_report.dropped_factories) == 46
    assert import_report.dropped_suppliers == ["SUP-038"]


def test_shared_toy_gets_its_own_row_and_bom_per_finisher(db):
    toys = {t.finisher_id: t for t in db.scalars(select(Toy).where(Toy.toy_id == "TOY-0092"))}
    assert set(toys) == {"FIN-001", "FIN-004"}
    assert (toys["FIN-001"].retail_price_usd, toys["FIN-004"].retail_price_usd) == (Decimal("12.27"), Decimal("12.36"))

    def bom(fin: str) -> set[tuple[str, int]]:
        rows = db.execute(
            select(BomLine.part_id, BomLine.quantity).where(BomLine.finisher_id == fin, BomLine.toy_id == "TOY-0092")
        )
        return {tuple(r) for r in rows.all()}

    assert len(bom("FIN-001")) == 47
    assert bom("FIN-001") == bom("FIN-004")


def test_missing_addresses_are_null_not_empty(db):
    f = db.get(Factory, "FAC-0197")  # no address in the CSV, but it makes parts, so it's kept
    assert (f.address_line, f.city, f.country) == (None, None, f.country)
    assert db.scalar(select(func.count()).select_from(Factory).where(Factory.city == "")) == 0


def test_supply_paths_count_every_source_of_every_bom_line(db):
    per_finisher = dict(db.execute(select(SupplyPath.finisher_id, func.count()).group_by(SupplyPath.finisher_id)).all())
    assert per_finisher["FIN-001"] == 1_303 and per_finisher["FIN-004"] == 1_599
    # A dual-sourced part gives two paths per BOM line, both saying source_count == 2.
    counts = db.scalars(
        select(SupplyPath.source_count).where(SupplyPath.finisher_id == "FIN-001", SupplyPath.part_id == "PRT-0235")
    ).all()
    assert counts and set(counts) == {2} and len(counts) % 2 == 0


class NoDatabase:
    """Validation must fail before anything is written."""

    def __getattr__(self, name):
        raise AssertionError(f"importer touched the database ({name}) before validating")


GOOD = {
    "finishers.csv": "finisher_id,finisher_name,hq_country\nFIN-001,Brightwell Toys,UK\nFIN-002,Other Toys,US\n",
    "suppliers.csv": "supplier_id,supplier_name,hq_country\nSUP-001,Acme,China\n",
    "factories.csv": "factory_id,supplier_id,factory_name,address_line,city,country\n"
    "FAC-0001,SUP-001,Acme — Plant,1 Road,Shenzhen,China\n",
    "parts.csv": "part_id,part_name,supplier_id,factory_id,unit_cost_usd\nPRT-0001,wheel,SUP-001,FAC-0001,0.50\n",
    "toys.csv": "toy_id,toy_name,finisher_id,retail_price_usd,units_per_year\nTOY-0001,Robot,FIN-001,10.00,100\n",
    "bill_of_materials.csv": "toy_id,part_id,quantity\nTOY-0001,PRT-0001,4\n",
}


def write_csvs(folder: Path, **changes: str) -> Path:
    for name, text in GOOD.items():
        (folder / name).write_text(changes.get(name.removesuffix(".csv"), text), encoding="utf-8")
    return folder


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        (
            {"parts": GOOD["parts.csv"].replace("SUP-001,FAC", "SUP-002,FAC")},
            "factory FAC-0001 belongs to SUP-001",
        ),
        (
            {"parts": GOOD["parts.csv"] + "PRT-0001,gear,SUP-001,FAC-0001,0.40\n"},
            "PRT-0001 has two different names",
        ),
        (
            {"toys": GOOD["toys.csv"] + "TOY-0001,Robot Deluxe,FIN-002,11.00,50\n"},
            "TOY-0001 has different names",
        ),
        (
            {"bill_of_materials": GOOD["bill_of_materials.csv"] + "TOY-0001,PRT-0001,2\n"},
            "duplicate line",
        ),
        (
            {"bill_of_materials": "toy_id,part_id,quantity\nTOY-0001,PRT-0001,0\n"},
            "quantity <= 0",
        ),
    ],
    ids=["supplier-mismatch", "part-renamed", "shared-toy-renamed", "duplicate-bom-line", "zero-quantity"],
)
def test_bad_data_fails_loudly_before_writing(tmp_path, changes, message):
    with pytest.raises(BadData, match=message):
        import_all(NoDatabase(), write_csvs(tmp_path, **changes))
