"""Health check endpoint."""

from fastapi import APIRouter

from app.config import settings
from app.models.schemas import HealthResponse
from app.services.gemini_service import gemini_service

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    configured = settings.is_gemini_configured
    active_model = None
    message = (
        "RaahAI backend is running and Gemini is configured."
        if configured
        else "RaahAI backend is running, but GEMINI_API_KEY is not configured yet."
    )
    if configured:
        try:
            active_model = gemini_service.resolve_model()
        except Exception as exc:
            message = f"RaahAI backend is running, but Gemini initialization reported: {exc}"

    return HealthResponse(
        status="ok",
        app="RaahAI",
        gemini_configured=configured,
        configured_model=settings.gemini_model,
        active_model=active_model,
        storage_backend=settings.storage_backend,
        message=message,
    )
