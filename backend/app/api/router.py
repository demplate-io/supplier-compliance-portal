from fastapi import APIRouter

from app.api.routes import auth, case, impact, parts, suppliers, toys

api_router = APIRouter(prefix="/api")
for module in (auth, toys, parts, suppliers, impact, case):
    api_router.include_router(module.router)
