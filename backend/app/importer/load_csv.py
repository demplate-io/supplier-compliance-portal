"""CSVs -> tables. Bad data fails loudly; only what can't reach a toy is dropped (docs/decisions.md D9)."""

import csv
from collections import defaultdict
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.importer.supply_paths import rebuild_supply_paths
from app.models import (
    BomLine,
    Factory,
    Finisher,
    Part,
    PartSource,
    Supplier,
    SupplyPath,
    Toy,
    User,
)

DEMO_PASSWORD = "fairtoy"
EXTRA_USERS = {"fin-001-b": "FIN-001"}  # a finisher can have more than one user


class BadData(Exception):
    """The CSVs break an assumption the schema relies on."""


@dataclass
class ImportReport:
    counts: dict[str, int] = field(default_factory=dict)
    dual_sourced_parts: list[str] = field(default_factory=list)
    shared_toys: list[str] = field(default_factory=list)
    factories_missing_address: list[str] = field(default_factory=list)
    dropped_factories: list[str] = field(default_factory=list)
    dropped_suppliers: list[str] = field(default_factory=list)

    def lines(self) -> list[str]:
        out = [f"{table:<16}{n:>7,}" for table, n in self.counts.items()]
        out += [
            f"dual-sourced parts ({len(self.dual_sourced_parts)}): {', '.join(self.dual_sourced_parts)}",
            f"shared toy ids ({len(self.shared_toys)}): {', '.join(self.shared_toys)}",
            f"factories missing address ({len(self.factories_missing_address)}): "
            f"{', '.join(self.factories_missing_address)}",
            f"dropped idle factories ({len(self.dropped_factories)}): {', '.join(self.dropped_factories)}",
            f"dropped suppliers ({len(self.dropped_suppliers)}): {', '.join(self.dropped_suppliers)}",
        ]
        return out


def _read(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as f:
        return [{k.strip(): (v or "").strip() for k, v in row.items()} for row in csv.DictReader(f)]


def import_all(db: Session, data_dir: Path) -> ImportReport:
    report = ImportReport()
    finishers = _read(data_dir / "finishers.csv")
    suppliers = _read(data_dir / "suppliers.csv")
    factories = _read(data_dir / "factories.csv")
    parts = _read(data_dir / "parts.csv")
    toys = _read(data_dir / "toys.csv")
    bom = _read(data_dir / "bill_of_materials.csv")

    # Validate everything before inserting anything.
    factory_supplier = {r["factory_id"]: r["supplier_id"] for r in factories}
    part_names: dict[str, str] = {}
    sources_per_part: dict[str, int] = defaultdict(int)
    for r in parts:
        if factory_supplier.get(r["factory_id"]) != r["supplier_id"]:
            raise BadData(
                f"parts.csv: {r['part_id']} says supplier {r['supplier_id']} but factory "
                f"{r['factory_id']} belongs to {factory_supplier.get(r['factory_id'])}"
            )
        if part_names.setdefault(r["part_id"], r["part_name"]) != r["part_name"]:
            raise BadData(f"parts.csv: {r['part_id']} has two different names")
        sources_per_part[r["part_id"]] += 1
    report.dual_sourced_parts = sorted(p for p, n in sources_per_part.items() if n > 1)

    used_factories = {r["factory_id"] for r in parts}
    used_suppliers = {r["supplier_id"] for r in parts}
    report.dropped_factories = sorted(r["factory_id"] for r in factories if r["factory_id"] not in used_factories)
    report.dropped_suppliers = sorted(r["supplier_id"] for r in suppliers if r["supplier_id"] not in used_suppliers)
    kept_factories = [r for r in factories if r["factory_id"] in used_factories]
    report.factories_missing_address = sorted(
        r["factory_id"] for r in factories if not r["address_line"] or not r["city"]
    )

    finishers_by_toy: dict[str, list[str]] = defaultdict(list)
    toy_names: dict[str, str] = {}
    for r in toys:
        finishers_by_toy[r["toy_id"]].append(r["finisher_id"])
        if toy_names.setdefault(r["toy_id"], r["toy_name"]) != r["toy_name"]:
            raise BadData(f"toys.csv: {r['toy_id']} has different names for different finishers")
    report.shared_toys = sorted(t for t, fins in finishers_by_toy.items() if len(fins) > 1)

    seen_lines: set[tuple[str, str]] = set()
    for r in bom:
        key = (r["toy_id"], r["part_id"])
        if key in seen_lines:
            raise BadData(f"bill_of_materials.csv: duplicate line {key}")
        if int(r["quantity"]) <= 0:
            raise BadData(f"bill_of_materials.csv: quantity <= 0 on {key}")
        if r["part_id"] not in part_names:
            raise BadData(f"bill_of_materials.csv: unknown part {r['part_id']}")
        seen_lines.add(key)

    # Insert, parents first.
    db.execute(
        insert(Finisher),
        [
            {"finisher_id": r["finisher_id"], "name": r["finisher_name"], "hq_country": r["hq_country"]}
            for r in finishers
        ],
    )
    db.execute(
        insert(Supplier),
        [
            {"supplier_id": r["supplier_id"], "name": r["supplier_name"], "hq_country": r["hq_country"]}
            for r in suppliers
            if r["supplier_id"] in used_suppliers
        ],
    )
    db.execute(
        insert(Factory),
        [
            {
                "factory_id": r["factory_id"],
                "supplier_id": r["supplier_id"],
                "name": r["factory_name"],
                "address_line": r["address_line"] or None,
                "city": r["city"] or None,
                "country": r["country"],
            }
            for r in kept_factories
        ],
    )
    db.execute(insert(Part), [{"part_id": p, "name": n} for p, n in part_names.items()])
    db.execute(
        insert(PartSource),
        [
            {
                "part_id": r["part_id"],
                "supplier_id": r["supplier_id"],
                "factory_id": r["factory_id"],
                "unit_cost_usd": Decimal(r["unit_cost_usd"]),
            }
            for r in parts
        ],
    )
    db.execute(
        insert(Toy),
        [
            {
                "finisher_id": r["finisher_id"],
                "toy_id": r["toy_id"],
                "name": r["toy_name"],
                "retail_price_usd": Decimal(r["retail_price_usd"]),
                "units_per_year": int(r["units_per_year"]),
            }
            for r in toys
        ],
    )
    # The CSV BOM is keyed by toy only: each finisher with the toy gets its own copy (D6).
    db.execute(
        insert(BomLine),
        [
            {"finisher_id": fin, "toy_id": r["toy_id"], "part_id": r["part_id"], "quantity": int(r["quantity"])}
            for r in bom
            for fin in finishers_by_toy.get(r["toy_id"], [])
        ],
    )

    usernames = {r["finisher_id"].lower(): r["finisher_id"] for r in finishers} | EXTRA_USERS
    db.execute(
        insert(User),
        [
            {
                "finisher_id": fin,
                "username": username,
                "password_hash": hash_password(DEMO_PASSWORD),
            }
            for username, fin in usernames.items()
        ],
    )

    paths = rebuild_supply_paths(db)
    expected = sum(sources_per_part[r["part_id"]] * len(finishers_by_toy.get(r["toy_id"], [])) for r in bom)
    if paths != expected:
        raise BadData(f"supply_paths has {paths} rows, expected {expected}")

    for model in (Finisher, Supplier, Factory, Part, PartSource, Toy, BomLine, User, SupplyPath):
        report.counts[model.__tablename__] = db.scalar(select(func.count()).select_from(model)) or 0
    db.commit()
    return report
