from sqlalchemy.orm import Session

from app.core.errors import NotFound
from app.core.tenant import Tenant
from app.domain.exposure import RANK, toy_hits
from app.repositories.supply_paths import flagged_paths, paths_for_toy, toy_rows
from app.schemas import BomLine, BomSource, ToyDetail, ToySummary
from app.services.mappers import by_exposure, factory_ref, supplier_ref, toy_summary, trace_step


def list_toys(db: Session, tenant: Tenant) -> list[ToySummary]:
    hits = toy_hits(flagged_paths(db, tenant))
    return sorted((toy_summary(r.Toy, r.part_count, hits) for r in toy_rows(db, tenant)), key=by_exposure)


def toy_detail(db: Session, tenant: Tenant, toy_id: str) -> ToyDetail:
    rows = toy_rows(db, tenant, [toy_id])
    if not rows:
        raise NotFound("Toy not found")
    paths = paths_for_toy(db, tenant, toy_id)
    flagged = [p for p in paths if p.flagged]
    hits = toy_hits(flagged)

    bom: dict[str, BomLine] = {}
    for p in paths:
        if p.part_id not in bom:
            bom[p.part_id] = BomLine(
                part_id=p.part_id,
                part_name=p.part_name,
                quantity=p.quantity,
                status=hits.part_statuses.get((toy_id, p.part_id), "clear"),
                sources=[],
            )
        bom[p.part_id].sources.append(
            BomSource(
                supplier=supplier_ref(p.supplier_id, p.supplier_name, p.flagged),
                factory=factory_ref(p),
                unit_cost_usd=p.unit_cost_usd,
            )
        )

    return ToyDetail(
        toy=toy_summary(rows[0].Toy, rows[0].part_count, hits),
        bom=sorted(bom.values(), key=lambda line: (RANK[line.status], line.part_id)),
        trace=[trace_step(p) for p in flagged],
    )
