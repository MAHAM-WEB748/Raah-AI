"""Medicine reading and reference assistant endpoint."""

from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.database import add_history_if_enabled
from app.models.schemas import LanguageCode, MedicineResponse
from app.services.gemini_service import GeminiConfigError, GeminiServiceError, gemini_service
from app.services.speech_service import (
    clean_for_speech,
    detect_preferred_language,
    safety_disclaimer,
)
from app.utils.image_utils import validate_and_prepare_image

router = APIRouter(prefix="/api/medicine", tags=["Medicine"])


@router.post("/analyze", response_model=MedicineResponse)
async def analyze_medicine(
    query: str = Form(""),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
    image: UploadFile | None = File(None),
) -> MedicineResponse:
    cleaned_query = (query or "").strip()
    resolved = detect_preferred_language(cleaned_query, "ur" if language == "ur" else "en")
    lang: LanguageCode = "ur" if resolved == "ur" else "en"

    has_image = image is not None and bool(image.filename)
    if not cleaned_query and not has_image:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a medicine packaging photo or enter a medicine name/question.",
        )

    image_bytes: bytes | None = None
    mime_type = "image/jpeg"
    if has_image and image is not None:
        image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        result, model_used = gemini_service.analyze_medicine(
            language=lang,
            pakistani_context=pakistani_context,
            query=cleaned_query,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    disclaimer = safety_disclaimer("medicine", lang)
    warnings_text = result["warnings"]
    confidence = result["confidence"]

    if confidence in {"low", "uncertain"} and not warnings_text:
        warnings_text = (
            "اس دوا کی شناخت یقینی نہیں ہے۔ براہ کرم فارماسسٹ یا ڈاکٹر سے تصدیق کریں۔"
            if lang == "ur"
            else "Medicine could not be identified with high confidence. Please confirm with a pharmacist or doctor."
        )

    spoken = clean_for_speech(
        f"{result['medicine_name']}. {result['general_purpose']} {warnings_text} {disclaimer}"
    )
    add_history_if_enabled(
        mode="medicine",
        language=lang,
        query=cleaned_query or None,
        summary=f"{result['medicine_name']}: {result['general_purpose']}",
    )

    return MedicineResponse(
        language=lang,
        medicine_name=result["medicine_name"],
        confidence=confidence,
        package_text_read=result["package_text_read"],
        general_purpose=result["general_purpose"],
        warnings=warnings_text,
        medical_disclaimer=disclaimer,
        spoken_text=spoken,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
