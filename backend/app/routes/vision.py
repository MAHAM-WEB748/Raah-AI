"""Vision scene description and object recognition endpoints."""

from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.database import add_history_if_enabled
from app.models.schemas import LanguageCode, VisionAnalysisResponse
from app.services.gemini_service import GeminiConfigError, GeminiServiceError, gemini_service
from app.services.speech_service import (
    clean_for_speech,
    detect_preferred_language,
    safety_disclaimer,
)
from app.utils.image_utils import validate_and_prepare_image

router = APIRouter(prefix="/api/vision", tags=["Vision"])


def _normalize_language(language: str) -> LanguageCode:
    return "ur" if language == "ur" else "en"


@router.post("/describe", response_model=VisionAnalysisResponse)
async def describe_surroundings(
    image: UploadFile = File(...),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
) -> VisionAnalysisResponse:
    lang = _normalize_language(language)
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        summary, model_used = gemini_service.describe_scene(
            image_bytes=image_bytes,
            mime_type=mime_type,
            language=lang,
            pakistani_context=pakistani_context,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    spoken = clean_for_speech(summary)
    add_history_if_enabled(mode="scene", language=lang, summary=summary)

    return VisionAnalysisResponse(
        mode="scene",
        language=lang,
        summary=summary,
        spoken_text=spoken,
        safety_notice=safety_disclaimer("scene", lang),
        pakistani_context=pakistani_context,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.post("/objects", response_model=VisionAnalysisResponse)
async def recognize_objects(
    image: UploadFile = File(...),
    question: str = Form(""),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
) -> VisionAnalysisResponse:
    lang = "ur" if detect_preferred_language(question, _normalize_language(language)) == "ur" else "en"
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        summary, model_used = gemini_service.recognize_objects(
            image_bytes=image_bytes,
            mime_type=mime_type,
            question=question,
            language=lang,
            pakistani_context=pakistani_context,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    spoken = clean_for_speech(summary)
    add_history_if_enabled(mode="objects", language=lang, summary=summary, query=question or None)

    return VisionAnalysisResponse(
        mode="objects",
        language=lang,
        summary=summary,
        spoken_text=spoken,
        safety_notice=safety_disclaimer("objects", lang),
        pakistani_context=pakistani_context,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.post("/safety", response_model=VisionAnalysisResponse)
async def scan_safety_hazards(
    image: UploadFile = File(...),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
) -> VisionAnalysisResponse:
    lang = _normalize_language(language)
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        summary, model_used = gemini_service.scan_safety_hazards(
            image_bytes=image_bytes,
            mime_type=mime_type,
            language=lang,
            pakistani_context=pakistani_context,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    spoken = clean_for_speech(summary)
    add_history_if_enabled(mode="safety", language=lang, summary=summary)

    return VisionAnalysisResponse(
        mode="safety",
        language=lang,
        summary=summary,
        spoken_text=spoken,
        safety_notice=safety_disclaimer("safety", lang),
        pakistani_context=pakistani_context,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.post("/colors", response_model=VisionAnalysisResponse)
async def identify_colors(
    image: UploadFile = File(...),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
) -> VisionAnalysisResponse:
    lang = _normalize_language(language)
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        summary, model_used = gemini_service.identify_colors(
            image_bytes=image_bytes,
            mime_type=mime_type,
            language=lang,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    spoken = clean_for_speech(summary)
    add_history_if_enabled(mode="colors", language=lang, summary=summary)

    return VisionAnalysisResponse(
        mode="colors",
        language=lang,
        summary=summary,
        spoken_text=spoken,
        safety_notice=safety_disclaimer("colors", lang),
        pakistani_context=pakistani_context,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
