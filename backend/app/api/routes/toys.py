from fastapi import APIRouter

from app.api.deps import DB, CurrentTenant
from app.schemas import Error, ToyDetail, ToysResponse
from app.services import toys

router = APIRouter(prefix="/toys", tags=["toys"], responses={401: {"model": Error}})


@router.get("")
def list_toys(db: DB, tenant: CurrentTenant) -> ToysResponse:
    return ToysResponse(items=toys.list_toys(db, tenant))


@router.get("/{toy_id}", responses={404: {"model": Error}})
def get_toy(toy_id: str, db: DB, tenant: CurrentTenant) -> ToyDetail:
    return toys.toy_detail(db, tenant, toy_id)
