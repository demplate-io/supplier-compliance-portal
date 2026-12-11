from collections.abc import Sequence

from sqlalchemy import Row, exists, select
from sqlalchemy.orm import Session

from app.core.tenant import Tenant
from app.models import Supplier, SupplierFlag, User


def active_flags(db: Session, tenant: Tenant) -> Sequence[Row[SupplierFlag, str, str]]:
    stmt = (
        select(SupplierFlag, Supplier.name.label("supplier_name"), User.username.label("flagged_by"))
        .join(Supplier, Supplier.supplier_id == SupplierFlag.supplier_id)
        .join(User, User.id == SupplierFlag.flagged_by_user_id)
        .where(SupplierFlag.finisher_id == tenant.finisher_id, SupplierFlag.cleared_at.is_(None))
        .order_by(SupplierFlag.flagged_at, SupplierFlag.id)
    )
    return db.execute(stmt).all()


def active_flag(db: Session, tenant: Tenant, supplier_id: str) -> SupplierFlag | None:
    return db.scalar(
        select(SupplierFlag).where(
            SupplierFlag.finisher_id == tenant.finisher_id,
            SupplierFlag.supplier_id == supplier_id,
            SupplierFlag.cleared_at.is_(None),
        )
    )


def has_active_flags(db: Session, tenant: Tenant) -> bool:
    return bool(
        db.scalar(
            select(exists().where(SupplierFlag.finisher_id == tenant.finisher_id, SupplierFlag.cleared_at.is_(None)))
        )
    )
