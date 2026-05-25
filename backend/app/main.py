from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
import os

from app.api.v1.router import api_router
from app.core.config import settings

# Create upload directory
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="CA Tracker API",
    description="API for CA Firm Management and Client Tracking",
    version="1.0.0",
    docs_url="/api/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/api/redoc" if settings.ENVIRONMENT != "production" else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

# NOTE: /uploads is NOT served publicly — use GET /api/v1/documents/file/{id} with auth


@app.get("/health")
def health_check():
    return {"status": "ok", "version": "1.0.0"}
