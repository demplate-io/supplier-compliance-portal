"""The only place a request becomes a Tenant: no endpoint takes a finisher id from the client."""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.tenant import Tenant
from app.services.auth import tenant_for_token

_bearer = HTTPBearer(auto_error=False)

DB = Annotated[Session, Depends(get_db)]


def _unauthorized() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def bearer_token(creds: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> str:
    if creds is None or not creds.credentials:
        raise _unauthorized()
    return creds.credentials


def current_tenant(db: DB, token: Annotated[str, Depends(bearer_token)]) -> Tenant:
    tenant = tenant_for_token(db, token)
    if tenant is None:
        raise _unauthorized()
    return tenant


CurrentTenant = Annotated[Tenant, Depends(current_tenant)]
Token = Annotated[str, Depends(bearer_token)]
