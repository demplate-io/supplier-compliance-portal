from fastapi import APIRouter, HTTPException, status

from app.api.deps import DB, CurrentTenant, Token
from app.schemas import Error, LoginRequest, LoginResponse, MeResponse
from app.services import auth

router = APIRouter(tags=["auth"], responses={401: {"model": Error}})


@router.post("/auth/login")
def login(body: LoginRequest, db: DB) -> LoginResponse:
    result = auth.login(db, body.username, body.password)
    if result is None:  # same answer for unknown user and wrong password
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Wrong username or password")
    return result


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(db: DB, tenant: CurrentTenant, token: Token) -> None:
    auth.logout(db, tenant, token)


@router.get("/me")
def me(db: DB, tenant: CurrentTenant) -> MeResponse:
    return auth.me(db, tenant)
