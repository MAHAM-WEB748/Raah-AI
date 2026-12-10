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
    storage_backend: str = "sqlite_local"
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


class MedicineResponse(BaseModel):
    mode: str = "medicine"
    language: LanguageCode
    medicine_name: str
    confidence: Literal["high", "medium", "low", "uncertain"]
    package_text_read: str
    general_purpose: str
    warnings: str
    medical_disclaimer: str
    spoken_text: str
    model_used: str
    timestamp: str


class CurrencyConvertRequest(BaseModel):
    amount: float | None = Field(default=None, gt=0)
    from_currency: str | None = None
    to_currency: str | None = None
    query: str | None = None
    language: LanguageCode = "en"


class CurrencyConvertResponse(BaseModel):
    mode: str = "currency_convert"
    language: LanguageCode
    amount: float
    from_currency: str
    to_currency: str
    exchange_rate: float
    converted_amount: float
    last_updated: str
    source: str
    summary: str
    spoken_text: str
    timestamp: str


class CurrencyRatesResponse(BaseModel):
    base_currency: str
    last_updated: str
    source: str
    rates: dict[str, float]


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
