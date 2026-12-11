from datetime import UTC

from app.domain.exposure import ToyHits, exposure_usd, is_sole_source
from app.models import SupplierFlag, Toy
from app.repositories.supply_paths import AnyRow
from app.schemas import FactoryRef, Flag, SupplierRef, ToySummary, TraceStep


def supplier_ref(supplier_id: str, name: str, flagged: bool) -> SupplierRef:
    return SupplierRef(supplier_id=supplier_id, name=name, flagged=flagged)


def factory_ref(row: AnyRow) -> FactoryRef:
    return FactoryRef(
        factory_id=row.factory_id,
        name=row.factory_name,
        address_line=row.address_line,
        city=row.city,
        country=row.country,
    )


def trace_step(row: AnyRow) -> TraceStep:
    return TraceStep(
        part_id=row.part_id,
        part_name=row.part_name,
        quantity=row.quantity,
        supplier=supplier_ref(row.supplier_id, row.supplier_name, True),
        factory=factory_ref(row),
        sole_source=is_sole_source(row),
    )


def flag_out(flag: SupplierFlag, flagged_by: str) -> Flag:
    return Flag(
        supplier_id=flag.supplier_id,
        reason=flag.reason,
        flagged_by=flagged_by,
        flagged_at=flag.flagged_at.astimezone(UTC),
    )


def toy_summary(toy: Toy, part_count: int, hits: ToyHits) -> ToySummary:
    return ToySummary(
        toy_id=toy.toy_id,
        name=toy.name,
        retail_price_usd=toy.retail_price_usd,
        units_per_year=toy.units_per_year,
        exposure_usd=exposure_usd(toy.retail_price_usd, toy.units_per_year),
        status=hits.status(toy.toy_id),
        part_count=part_count,
        flagged_part_count=hits.parts[toy.toy_id],
        flagged_piece_count=hits.pieces[toy.toy_id],
    )


def by_exposure(toy: ToySummary) -> tuple[float, str]:
    return (-toy.exposure_usd, toy.toy_id)
