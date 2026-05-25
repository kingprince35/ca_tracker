from fastapi import APIRouter

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.clients import router as clients_router
from app.api.v1.endpoints.compliance import router as compliance_router
from app.api.v1.endpoints.documents import router as documents_router
from app.api.v1.endpoints.export import router as export_router
from app.api.v1.endpoints.other import (
    tasks_router,
    queries_router,
    users_router,
    dashboard_router,
    audit_router,
)
from app.api.v1.endpoints.assistant import router as assistant_router
from app.api.v1.endpoints.superadmin import router as superadmin_router

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(clients_router)
api_router.include_router(compliance_router)
api_router.include_router(tasks_router)
api_router.include_router(queries_router)
api_router.include_router(users_router)
api_router.include_router(documents_router)
api_router.include_router(export_router)
api_router.include_router(dashboard_router)
api_router.include_router(audit_router)
api_router.include_router(assistant_router)
api_router.include_router(superadmin_router)
