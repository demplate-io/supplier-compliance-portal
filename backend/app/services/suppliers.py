from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import Conflict, NotFound
from app.core.tenant import Tenant
from app.models import SupplierFlag
from app.repositories.flags import active_flag, active_flags
from app.repositories.supply_paths import supplier_in_graph, supplier_rollup
from app.schemas import Flag, SupplierSummary
from app.services import case
from app.services.mappers import flag_out


def list_suppliers(db: Session, tenant: Tenant) -> list[SupplierSummary]:
    flags = {r.SupplierFlag.supplier_id: flag_out(r.SupplierFlag, r.flagged_by) for r in active_flags(db, tenant)}
    items = [
        SupplierSummary(
            supplier_id=r.supplier_id,
            name=r.name,
            hq_country=r.hq_country,
            flag=flags.get(r.supplier_id),
            part_count=r.part_count,
            toy_count=r.toy_count,
            exposure_usd=r.exposure_usd,
        )
        for r in supplier_rollup(db, tenant)
    ]
    return sorted(items, key=lambda s: (s.flag is None, -s.exposure_usd, s.supplier_id))


def flag_supplier(db: Session, tenant: Tenant, supplier_id: str, reason: str) -> Flag:
    if not supplier_in_graph(db, tenant, supplier_id):
        raise NotFound("Supplier not found")
    if active_flag(db, tenant, supplier_id):
        raise Conflict("Supplier is already flagged")
    flag = SupplierFlag(
        finisher_id=tenant.finisher_id,
        supplier_id=supplier_id,
        reason=reason,
        flagged_by_user_id=tenant.user_id,
        flagged_at=datetime.now(UTC),
    )
    db.add(flag)
    try:
        db.commit()
    except IntegrityError:  # a concurrent request won; the partial unique index caught it
        db.rollback()
        raise Conflict("Supplier is already flagged") from None
    return flag_out(flag, tenant.username)


def clear_flag(db: Session, tenant: Tenant, supplier_id: str) -> None:
    """The flag row stays as history (docs/decisions.md D5)."""
    if not supplier_in_graph(db, tenant, supplier_id):
        raise NotFound("Supplier not found")
    flag = active_flag(db, tenant, supplier_id)
    if flag is None:
        raise Conflict("No active flag to clear")
    flag.cleared_at = datetime.now(UTC)
    flag.cleared_by_user_id = tenant.user_id
    db.flush()
    case.drop_supplier(db, tenant, supplier_id)
    db.commit()
