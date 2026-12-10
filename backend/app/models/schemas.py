"""Pydantic schemas for RaahAI API requests and responses."""

from typing import Literal
from pydantic import BaseModel, Field


LanguageCode = Literal["en", "ur"]


class HealthResponse(BaseModel):
    status: str
    app: str
    gemini_configured: bool
    configured_model: str
    active_model: str | None = None
    message: str


class VisionAnalysisResponse(BaseModel):
    mode: str
    language: LanguageCode
    summary: str
    spoken_text: str
    safety_notice: str
    pakistani_context: bool
    model_used: str
    timestamp: str


class OCRResponse(BaseModel):
    mode: str = "ocr"
    language: LanguageCode
    extracted_text: str
    explanation: str
    spoken_text: str
    detected_languages: list[str]
    safety_notice: str
    model_used: str
    timestamp: str


class CurrencyResponse(BaseModel):
    mode: str = "currency"
    language: LanguageCode
    denomination: str
    currency_name: str
    description: str
    confidence_note: str
    spoken_text: str
    disclaimer: str
    model_used: str
    timestamp: str


class VoiceAskResponse(BaseModel):
    mode: str = "voice"
    language: LanguageCode
    question: str
    answer: str
    spoken_text: str
    safety_notice: str
    model_used: str
    timestamp: str


class AudioTranscribeResponse(BaseModel):
    transcript: str
    language: LanguageCode
    model_used: str
    timestamp: str


class PreferencesSchema(BaseModel):
    language: LanguageCode = "en"
    pakistani_context: bool = True
    auto_speak: bool = True
    speech_rate: float = Field(default=1.0, ge=0.6, le=1.6)
    high_contrast: bool = False
    large_text: bool = False
    save_history: bool = False


class HistoryItemSchema(BaseModel):
    id: int
    mode: str
    language: str
    query: str | None = None
    summary: str
    created_at: str


class ClearHistoryResponse(BaseModel):
    cleared_count: int
    message: str
