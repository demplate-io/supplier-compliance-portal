from fastapi import APIRouter

from app.api.deps import DB, CurrentTenant
from app.schemas import AlternativesResponse, Error
from app.services import parts

router = APIRouter(prefix="/parts", tags=["parts"], responses={401: {"model": Error}})


@router.get("/{part_id}/alternatives", responses={404: {"model": Error}})
def get_alternatives(part_id: str, db: DB, tenant: CurrentTenant) -> AlternativesResponse:
    return AlternativesResponse(items=parts.alternatives(db, tenant, part_id))
