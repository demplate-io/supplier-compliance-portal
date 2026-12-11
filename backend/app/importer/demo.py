"""Demo data for `--demo`, not from the CSVs: fin-001 has flagged three suppliers (26 of 36 toys hit)
and four toys are part-way through their case. The e2e tests seed it; the backend tests don't."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.tenant import Tenant
from app.models import Case, CaseHistory, SupplierFlag, User
from app.schemas import BomSource, CaseState, Halt, ImpactToy, NewSource, Recall, Stamp, ToyCase
from app.services.impact import impact_summary
from app.services.parts import alternatives
from app.services.toys import toy_detail

DEMO_FLAGS = [
    # (username, supplier_id, reason, flagged_at)
    ("fin-001", "SUP-014", "Audit finding: Audit report Nov 2026 (demo data)", datetime(2026, 12, 8, 9, 0, tzinfo=UTC)),
    (
        "fin-001",
        "SUP-019",
        "Media report: Labour Watch, 8 Dec 2026 (demo data)",
        datetime(2026, 12, 8, 15, 30, tzinfo=UTC),
    ),
    (
        "fin-001",
        "SUP-046",
        "Inspection: site visit Binh Duong, 9 Dec 2026 (demo data)",
        datetime(2026, 12, 9, 11, 0, tzinfo=UTC),
    ),
]


def seed_demo(db: Session) -> list[str]:
    lines = []
    for username, supplier_id, reason, flagged_at in DEMO_FLAGS:
        user = db.scalars(select(User).where(User.username == username)).one()
        db.add(
            SupplierFlag(
                finisher_id=user.finisher_id,
                supplier_id=supplier_id,
                reason=reason,
                flagged_by_user_id=user.id,
                flagged_at=flagged_at,
            )
        )
        lines.append(f"demo flag: {username} flagged {supplier_id}")
    db.commit()
    lines.append(seed_case(db, "fin-001"))
    return lines


# toy name -> (recall stages done: notified, pulled, closed; new-source stages done: spec, ordered, received)
DEMO_PROGRESS = {
    "Echo Camp": (3, 3),  # Resolved
    "Juniper Camp": (3, 2),  # In progress
    "Nimbus Rover": (2, 1),  # In progress
    "Willow Pony": (1, None),  # Open
}


def _at(day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 12, day, hour, minute, tzinfo=UTC)


def seed_case(db: Session, username: str) -> str:
    user = db.scalars(select(User).where(User.username == username)).one()
    tenant = Tenant(user.finisher_id, user.id, user.username)
    impact = impact_summary(db, tenant)

    def stamp(day: int, hour: int, minute: int = 0, done: bool = True) -> Stamp | None:
        return Stamp(at=_at(day, hour, minute), by=username) if done else None

    state = CaseState(halts={f.supplier_id: Halt(halted=stamp(9, 9, 30)) for f in impact.flagged_suppliers})
    for toy in impact.toys:
        if toy.name not in DEMO_PROGRESS:
            continue
        assert toy.status == "affected", toy.name
        recall_done, source_done = DEMO_PROGRESS[toy.name]
        suppliers = sorted({t.supplier.supplier_id for t in toy.trace})
        recall = Recall(
            at=_at(9, 10),
            by=username,
            suppliers=suppliers,
            pulled=stamp(10, 8, done=recall_done >= 2),
            closed=stamp(10, 9, done=recall_done >= 3),
        )
        sources: dict[str, NewSource] = {}
        if source_done is not None:
            for part_id in dict.fromkeys(t.part_id for t in toy.trace):
                option, label = _first_option(db, tenant, toy, part_id)
                sources[part_id] = NewSource(
                    at=_at(9, 11),
                    by=username,
                    suppliers=suppliers,
                    key=option.factory.factory_id,
                    supplier_id=option.supplier.supplier_id,
                    label=label,
                    spec=stamp(10, 10, done=source_done >= 1),
                    ordered=stamp(10, 11, done=source_done >= 2),
                    received=stamp(10, 12, done=source_done >= 3),
                )
        state.toys[toy.toy_id] = ToyCase(recall=recall, sources=sources)

    saved = state.model_dump(mode="json")
    now = _at(10, 9)
    db.add(Case(finisher_id=tenant.finisher_id, version=1, state=saved, saved_at=now, saved_by_user_id=user.id))
    db.add(CaseHistory(finisher_id=tenant.finisher_id, version=1, state=saved, saved_at=now, saved_by_user_id=user.id))
    db.commit()
    return f"demo case: {username} has {len(state.toys)} toys under way, {len(state.halts)} order halts"


def _first_option(db: Session, tenant: Tenant, toy: ImpactToy, part_id: str) -> tuple[BomSource, str]:
    """The app's first option: the part's own clean source, else the cheapest alternative."""
    line = next(b for b in toy_detail(db, tenant, toy.toy_id).bom if b.part_id == part_id)
    own = [s for s in line.sources if not s.supplier.flagged]
    option = (own or alternatives(db, tenant, part_id))[0]
    return option, f"{line.part_name} → {option.supplier.name} ({option.factory.factory_id})"
