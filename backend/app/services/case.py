from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.errors import Conflict, NotFound
from app.core.tenant import Tenant
from app.models import Case, CaseHistory
from app.repositories.flags import has_active_flags
from app.repositories.supply_paths import my_supplier_ids, my_toy_ids
from app.schemas import CaseResponse, CaseState


def get_case(db: Session, tenant: Tenant) -> CaseResponse:
    case = db.get(Case, tenant.finisher_id)
    if case is None:
        return CaseResponse(version=0, state=CaseState())
    return CaseResponse(version=case.version, state=CaseState.model_validate(case.state))


def save_case(db: Session, tenant: Tenant, base_version: int, state: CaseState) -> CaseResponse:
    _check_ids(db, tenant, state)
    case = db.get(Case, tenant.finisher_id, with_for_update=True)
    current = case.version if case else 0
    if base_version != current:
        raise Conflict(f"The case changed since version {base_version}: it is at version {current}")
    if case is None:
        case = Case(finisher_id=tenant.finisher_id, version=0)
        db.add(case)
    _save_version(db, tenant, case, state)
    db.commit()
    return CaseResponse(version=case.version, state=state)


def drop_supplier(db: Session, tenant: Tenant, supplier_id: str) -> None:
    """After a flag is withdrawn: drop its halt, or with no flag left empty the case. The caller commits."""
    case = db.get(Case, tenant.finisher_id, with_for_update=True)
    if case is None:
        return
    current = CaseState.model_validate(case.state)
    if has_active_flags(db, tenant):
        state = current.model_copy(update={"halts": {k: v for k, v in current.halts.items() if k != supplier_id}})
    else:
        state = CaseState()
    if state != current:
        _save_version(db, tenant, case, state)


def _save_version(db: Session, tenant: Tenant, case: Case, state: CaseState) -> None:
    saved = state.model_dump(mode="json")
    now = datetime.now(UTC)
    case.version += 1
    case.state = saved
    case.saved_at = now
    case.saved_by_user_id = tenant.user_id
    db.add(
        CaseHistory(
            finisher_id=tenant.finisher_id,
            version=case.version,
            state=saved,
            saved_at=now,
            saved_by_user_id=tenant.user_id,
        )
    )


def _check_ids(db: Session, tenant: Tenant, state: CaseState) -> None:
    if state.toys and set(state.toys) - my_toy_ids(db, tenant, state.toys):
        raise NotFound("Toy not found")
    if state.halts and set(state.halts) - my_supplier_ids(db, tenant, state.halts):
        raise NotFound("Supplier not found")
