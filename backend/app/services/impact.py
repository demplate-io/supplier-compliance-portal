from collections import defaultdict
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.tenant import Tenant
from app.domain.exposure import RANK, Status, exposure_usd, toy_hits
from app.repositories.flags import active_flags
from app.repositories.supply_paths import count_toys, flagged_paths, toy_rows
from app.schemas import ImpactResponse, ImpactTotals, ImpactToy, TraceStep
from app.services.mappers import by_exposure, supplier_ref, toy_summary, trace_step


def impact_summary(db: Session, tenant: Tenant) -> ImpactResponse:
    rows = flagged_paths(db, tenant)
    hits = toy_hits(rows)
    traces: dict[str, list[TraceStep]] = defaultdict(list)
    for row in rows:
        traces[row.toy_id].append(trace_step(row))

    toys: list[ImpactToy] = []
    exposure: dict[Status, Decimal] = defaultdict(Decimal)  # exact, not float
    for r in toy_rows(db, tenant, list(hits.statuses)):
        summary = toy_summary(r.Toy, r.part_count, hits)
        toys.append(ImpactToy(**summary.model_dump(), trace=traces[r.Toy.toy_id]))
        exposure[summary.status] += exposure_usd(r.Toy.retail_price_usd, r.Toy.units_per_year)
    toys.sort(key=lambda t: (RANK[t.status], *by_exposure(t)))

    return ImpactResponse(
        flagged_suppliers=[
            supplier_ref(f.SupplierFlag.supplier_id, f.supplier_name, True) for f in active_flags(db, tenant)
        ],
        totals=ImpactTotals(
            toys_total=count_toys(db, tenant),
            toys_affected=sum(t.status == "affected" for t in toys),
            toys_at_risk=sum(t.status == "at_risk" for t in toys),
            exposure_affected_usd=exposure["affected"],
            exposure_at_risk_usd=exposure["at_risk"],
        ),
        toys=toys,
    )
