from sqlalchemy import delete, func, insert, select, tuple_
from sqlalchemy.orm import Session

from app.models import BomLine, PartSource, SupplyPath


def rebuild_supply_paths(db: Session, toys: list[tuple[str, str]] | None = None) -> int:
    """Rebuilds the paths of `toys` ((finisher_id, toy_id) pairs), or of all toys. The caller commits."""
    source_count = select(PartSource.part_id, func.count().label("n")).group_by(PartSource.part_id).subquery()
    rows = (
        select(
            BomLine.finisher_id,
            BomLine.toy_id,
            PartSource.id,
            BomLine.part_id,
            BomLine.quantity,
            PartSource.supplier_id,
            PartSource.factory_id,
            source_count.c.n,
        )
        .join(PartSource, PartSource.part_id == BomLine.part_id)
        .join(source_count, source_count.c.part_id == BomLine.part_id)
    )
    clear = delete(SupplyPath)
    if toys is not None:
        if not toys:
            return 0
        rows = rows.where(tuple_(BomLine.finisher_id, BomLine.toy_id).in_(toys))
        clear = clear.where(tuple_(SupplyPath.finisher_id, SupplyPath.toy_id).in_(toys))

    db.execute(clear)
    db.execute(
        insert(SupplyPath).from_select(
            [
                "finisher_id",
                "toy_id",
                "source_id",
                "part_id",
                "quantity",
                "supplier_id",
                "factory_id",
                "source_count",
            ],
            rows,
        )
    )
    # rowcount isn't reliable for INSERT ... SELECT
    written = select(func.count()).select_from(SupplyPath)
    if toys is not None:
        written = written.where(tuple_(SupplyPath.finisher_id, SupplyPath.toy_id).in_(toys))
    return db.scalar(written) or 0
