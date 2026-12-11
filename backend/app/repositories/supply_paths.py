"""Reads of a finisher's supply tree, tenant first. Names are joined in, so no N+1."""

from collections.abc import Iterable, Sequence
from typing import Any, TypeVarTuple

from sqlalchemy import ColumnElement, Row, Select, and_, distinct, exists, func, select
from sqlalchemy.orm import Session

from app.core.tenant import Tenant
from app.models import Factory, Part, PartSource, Supplier, SupplierFlag, SupplyPath, Toy

_Ts = TypeVarTuple("_Ts")
AnyRow = Row[*tuple[Any, ...]]

_PATH_COLUMNS = (
    SupplyPath.toy_id,
    SupplyPath.part_id,
    Part.name.label("part_name"),
    SupplyPath.quantity,
    SupplyPath.source_count,
    SupplyPath.supplier_id,
    Supplier.name.label("supplier_name"),
    SupplyPath.factory_id,
    Factory.name.label("factory_name"),
    Factory.address_line,
    Factory.city,
    Factory.country,
)


def _active_flag(tenant: Tenant) -> ColumnElement[bool]:
    return and_(
        SupplierFlag.finisher_id == tenant.finisher_id,
        SupplierFlag.supplier_id == SupplyPath.supplier_id,
        SupplierFlag.cleared_at.is_(None),
    )


def _with_names(stmt: Select[*_Ts]) -> Select[*_Ts]:
    return (
        stmt.join(Part, Part.part_id == SupplyPath.part_id)
        .join(Supplier, Supplier.supplier_id == SupplyPath.supplier_id)
        .join(Factory, Factory.factory_id == SupplyPath.factory_id)
    )


def flagged_paths(db: Session, tenant: Tenant) -> Sequence[AnyRow]:
    stmt = _with_names(
        select(*_PATH_COLUMNS)
        .select_from(SupplyPath)
        .join(SupplierFlag, _active_flag(tenant))
        .where(SupplyPath.finisher_id == tenant.finisher_id)
    ).order_by(SupplyPath.toy_id, SupplyPath.part_id, SupplyPath.supplier_id)
    return db.execute(stmt).all()


def paths_for_toy(db: Session, tenant: Tenant, toy_id: str) -> Sequence[AnyRow]:
    stmt = _with_names(
        select(
            *_PATH_COLUMNS,
            PartSource.unit_cost_usd,
            SupplierFlag.id.is_not(None).label("flagged"),
        )
        .select_from(SupplyPath)
        .join(PartSource, PartSource.id == SupplyPath.source_id)
        .outerjoin(SupplierFlag, _active_flag(tenant))
        .where(SupplyPath.finisher_id == tenant.finisher_id, SupplyPath.toy_id == toy_id)
    ).order_by(SupplyPath.part_id, SupplyPath.source_id)
    return db.execute(stmt).all()


def toy_rows(db: Session, tenant: Tenant, toy_ids: list[str] | None = None) -> Sequence[AnyRow]:
    part_count = (
        select(SupplyPath.toy_id, func.count(distinct(SupplyPath.part_id)).label("part_count"))
        .where(SupplyPath.finisher_id == tenant.finisher_id)
        .group_by(SupplyPath.toy_id)
        .subquery()
    )
    stmt = (
        select(Toy, func.coalesce(part_count.c.part_count, 0).label("part_count"))
        .outerjoin(part_count, part_count.c.toy_id == Toy.toy_id)
        .where(Toy.finisher_id == tenant.finisher_id)
    )
    if toy_ids is not None:
        stmt = stmt.where(Toy.toy_id.in_(toy_ids))
    return db.execute(stmt).all()


def supplier_rollup(db: Session, tenant: Tenant) -> Sequence[AnyRow]:
    """Per supplier in my graph: parts, toys and the exposure of those toys."""
    mine = SupplyPath.finisher_id == tenant.finisher_id
    parts = (
        select(SupplyPath.supplier_id, func.count(distinct(SupplyPath.part_id)).label("part_count"))
        .where(mine)
        .group_by(SupplyPath.supplier_id)
        .subquery()
    )
    supplier_toys = select(SupplyPath.supplier_id, SupplyPath.toy_id).where(mine).distinct().subquery()
    toys = (
        select(
            supplier_toys.c.supplier_id,
            func.count().label("toy_count"),
            func.sum(Toy.retail_price_usd * Toy.units_per_year).label("exposure_usd"),
        )
        .join(Toy, and_(Toy.finisher_id == tenant.finisher_id, Toy.toy_id == supplier_toys.c.toy_id))
        .group_by(supplier_toys.c.supplier_id)
        .subquery()
    )
    stmt = (
        select(
            Supplier.supplier_id,
            Supplier.name,
            Supplier.hq_country,
            parts.c.part_count,
            toys.c.toy_count,
            toys.c.exposure_usd,
        )
        .join(parts, parts.c.supplier_id == Supplier.supplier_id)
        .join(toys, toys.c.supplier_id == Supplier.supplier_id)
    )
    return db.execute(stmt).all()


def alternative_sources(db: Session, tenant: Tenant, part_id: str, part_name: str, limit: int) -> Sequence[AnyRow]:
    """Same-name parts from unflagged suppliers I already use, cheapest per factory."""
    flagged = select(SupplierFlag.supplier_id).where(
        SupplierFlag.finisher_id == tenant.finisher_id, SupplierFlag.cleared_at.is_(None)
    )
    cheapest = (
        select(
            SupplyPath.factory_id,
            SupplyPath.supplier_id,
            func.min(PartSource.unit_cost_usd).label("unit_cost_usd"),
        )
        .join(PartSource, PartSource.id == SupplyPath.source_id)
        .join(Part, Part.part_id == SupplyPath.part_id)
        .where(
            SupplyPath.finisher_id == tenant.finisher_id,
            Part.name == part_name,
            SupplyPath.part_id != part_id,
            SupplyPath.supplier_id.not_in(flagged),
        )
        .group_by(SupplyPath.factory_id, SupplyPath.supplier_id)
        .subquery()
    )
    stmt = (
        select(
            cheapest.c.supplier_id,
            Supplier.name.label("supplier_name"),
            cheapest.c.factory_id,
            Factory.name.label("factory_name"),
            Factory.address_line,
            Factory.city,
            Factory.country,
            cheapest.c.unit_cost_usd,
        )
        .join(Supplier, Supplier.supplier_id == cheapest.c.supplier_id)
        .join(Factory, Factory.factory_id == cheapest.c.factory_id)
        .order_by(cheapest.c.unit_cost_usd, cheapest.c.factory_id)
        .limit(limit)
    )
    return db.execute(stmt).all()


def part_name_in_graph(db: Session, tenant: Tenant, part_id: str) -> str | None:
    return db.scalar(
        select(Part.name)
        .where(Part.part_id == part_id)
        .where(exists().where(SupplyPath.finisher_id == tenant.finisher_id, SupplyPath.part_id == part_id))
    )


def supplier_in_graph(db: Session, tenant: Tenant, supplier_id: str) -> bool:
    stmt = select(exists().where(SupplyPath.finisher_id == tenant.finisher_id, SupplyPath.supplier_id == supplier_id))
    return bool(db.scalar(stmt))


def count_toys(db: Session, tenant: Tenant) -> int:
    return db.scalar(select(func.count()).select_from(Toy).where(Toy.finisher_id == tenant.finisher_id)) or 0


def my_toy_ids(db: Session, tenant: Tenant, toy_ids: Iterable[str]) -> set[str]:
    return set(db.scalars(select(Toy.toy_id).where(Toy.finisher_id == tenant.finisher_id, Toy.toy_id.in_(toy_ids))))


def my_supplier_ids(db: Session, tenant: Tenant, supplier_ids: Iterable[str]) -> set[str]:
    return set(
        db.scalars(
            select(SupplyPath.supplier_id)
            .where(SupplyPath.finisher_id == tenant.finisher_id, SupplyPath.supplier_id.in_(supplier_ids))
            .distinct()
        )
    )
