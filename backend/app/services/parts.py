from sqlalchemy.orm import Session

from app.core.errors import NotFound
from app.core.tenant import Tenant
from app.repositories.supply_paths import alternative_sources, part_name_in_graph
from app.schemas import BomSource
from app.services.mappers import factory_ref, supplier_ref

MAX_ALTERNATIVES = 3


def alternatives(db: Session, tenant: Tenant, part_id: str) -> list[BomSource]:
    name = part_name_in_graph(db, tenant, part_id)
    if name is None:
        raise NotFound("Part not found")
    return [
        BomSource(
            supplier=supplier_ref(r.supplier_id, r.supplier_name, False),
            factory=factory_ref(r),
            unit_cost_usd=r.unit_cost_usd,
        )
        for r in alternative_sources(db, tenant, part_id, name, MAX_ALTERNATIVES)
    ]
