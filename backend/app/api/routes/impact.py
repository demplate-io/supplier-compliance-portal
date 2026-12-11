from fastapi import APIRouter

from app.api.deps import DB, CurrentTenant
from app.schemas import Error, ImpactResponse
from app.services import impact

router = APIRouter(prefix="/impact", tags=["impact"], responses={401: {"model": Error}})


@router.get("")
def get_impact(db: DB, tenant: CurrentTenant) -> ImpactResponse:
    return impact.impact_summary(db, tenant)
