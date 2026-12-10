"""Pakistani currency recognition endpoint."""

from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.database import add_history_if_enabled
from app.models.schemas import CurrencyResponse, LanguageCode
from app.services.gemini_service import GeminiConfigError, GeminiServiceError, gemini_service
from app.services.speech_service import clean_for_speech, safety_disclaimer
from app.utils.image_utils import validate_and_prepare_image

router = APIRouter(prefix="/api/currency", tags=["Currency"])


@router.post("/recognize", response_model=CurrencyResponse)
async def recognize_currency(
    image: UploadFile = File(...),
    language: str = Form("en"),
) -> CurrencyResponse:
    lang: LanguageCode = "ur" if language == "ur" else "en"
    image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        result, model_used = gemini_service.recognize_currency(
            image_bytes=image_bytes,
            mime_type=mime_type,
            language=lang,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    disclaimer = safety_disclaimer("currency", lang)
    spoken = clean_for_speech(
        f"{result['currency_name']}. {result['description']} {result['confidence_note']} {disclaimer}"
    )
    add_history_if_enabled(
        mode="currency",
        language=lang,
        summary=f"{result['denomination']}: {result['description']}",
    )

    return CurrencyResponse(
        language=lang,
        denomination=result["denomination"],
        currency_name=result["currency_name"],
        description=result["description"],
        confidence_note=result["confidence_note"],
        spoken_text=spoken,
        disclaimer=disclaimer,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
