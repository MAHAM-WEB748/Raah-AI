"""Smart OCR endpoint for Urdu and English reading."""

from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.database import add_history_if_enabled
from app.models.schemas import LanguageCode, OCRResponse
from app.services.gemini_service import GeminiConfigError, GeminiServiceError, gemini_service
from app.services.speech_service import clean_for_speech, safety_disclaimer
from app.utils.image_utils import validate_and_prepare_image

router = APIRouter(prefix="/api/ocr", tags=["OCR"])


@router.post("/read", response_model=OCRResponse)
async def read_text(
    image: UploadFile = File(...),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
) -> OCRResponse:
    lang: LanguageCode = "ur" if language == "ur" else "en"
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        result, model_used = gemini_service.read_text_ocr(
            image_bytes=image_bytes,
            mime_type=mime_type,
            language=lang,
            pakistani_context=pakistani_context,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    explanation = result["explanation"]
    extracted_text = result["extracted_text"]
    spoken = clean_for_speech(f"{explanation}")
    add_history_if_enabled(mode="ocr", language=lang, summary=explanation)

    return OCRResponse(
        language=lang,
        extracted_text=extracted_text,
        explanation=explanation,
        spoken_text=spoken,
        detected_languages=result["detected_languages"],
        safety_notice=safety_disclaimer("ocr", lang),
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
