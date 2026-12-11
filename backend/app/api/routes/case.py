from fastapi import APIRouter

from app.api.deps import DB, CurrentTenant
from app.schemas import CaseResponse, CaseSave, Error
from app.services import case

router = APIRouter(prefix="/case", tags=["case"], responses={401: {"model": Error}})


@router.get("")
def get_case(db: DB, tenant: CurrentTenant) -> CaseResponse:
    return case.get_case(db, tenant)


@router.put("", responses={404: {"model": Error}, 409: {"model": Error}})
def save_case(body: CaseSave, db: DB, tenant: CurrentTenant) -> CaseResponse:
    return case.save_case(db, tenant, body.base_version, body.state)
