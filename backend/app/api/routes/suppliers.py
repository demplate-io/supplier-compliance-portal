from fastapi import APIRouter, status

from app.api.deps import DB, CurrentTenant
from app.schemas import Error, Flag, FlagRequest, SuppliersResponse
from app.services import suppliers

router = APIRouter(prefix="/suppliers", tags=["suppliers"], responses={401: {"model": Error}})


@router.get("")
def list_suppliers(db: DB, tenant: CurrentTenant) -> SuppliersResponse:
    return SuppliersResponse(items=suppliers.list_suppliers(db, tenant))


@router.post(
    "/{supplier_id}/flag",
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": Error}, 409: {"model": Error}},
)
def flag_supplier(supplier_id: str, body: FlagRequest, db: DB, tenant: CurrentTenant) -> Flag:
    return suppliers.flag_supplier(db, tenant, supplier_id, body.reason)


@router.delete(
    "/{supplier_id}/flag",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": Error}, 409: {"model": Error}},
)
def clear_flag(supplier_id: str, db: DB, tenant: CurrentTenant) -> None:
    suppliers.clear_flag(db, tenant, supplier_id)
