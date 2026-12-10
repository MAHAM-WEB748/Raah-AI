"""SQLite-backed user accessibility preferences and opt-in history routes."""

from fastapi import APIRouter

from app.database import clear_history, get_preferences, list_history, update_preferences
from app.models.schemas import ClearHistoryResponse, HistoryItemSchema, PreferencesSchema

router = APIRouter(prefix="/api", tags=["Preferences"])


@router.get("/preferences", response_model=PreferencesSchema)
async def read_preferences() -> PreferencesSchema:
    return PreferencesSchema(**get_preferences())


@router.put("/preferences", response_model=PreferencesSchema)
async def save_preferences(payload: PreferencesSchema) -> PreferencesSchema:
    updated = update_preferences(payload.model_dump())
    return PreferencesSchema(**updated)


@router.get("/history", response_model=list[HistoryItemSchema])
async def read_history(limit: int = 20) -> list[HistoryItemSchema]:
    items = list_history(limit=min(max(limit, 1), 50))
    return [HistoryItemSchema(**item) for item in items]


@router.delete("/history", response_model=ClearHistoryResponse)
async def delete_history() -> ClearHistoryResponse:
    count = clear_history()
    return ClearHistoryResponse(
        cleared_count=count,
        message=f"Cleared {count} saved history item(s).",
    )
