"""Conversational Voice Assistant endpoint."""

import io
from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from gtts import gTTS

from app.database import add_history_if_enabled
from app.models.schemas import AudioTranscribeResponse, LanguageCode, VoiceAskResponse
from app.services.gemini_service import GeminiConfigError, GeminiServiceError, gemini_service
from app.services.speech_service import (
    clean_for_speech,
    detect_preferred_language,
    safety_disclaimer,
)
from app.utils.image_utils import validate_and_prepare_image

router = APIRouter(prefix="/api/voice", tags=["Voice"])

ALLOWED_AUDIO_MIME_TYPES = {
    "audio/webm",
    "audio/ogg",
    "audio/wav",
    "audio/wave",
    "audio/x-wav",
    "audio/mp4",
    "audio/mpeg",
    "audio/mp3",
}


@router.post("/transcribe", response_model=AudioTranscribeResponse)
async def transcribe_voice_audio(
    audio: UploadFile = File(...),
    language: str = Form("en"),
) -> AudioTranscribeResponse:
    """Transcribe recorded microphone audio via Gemini multimodal audio understanding."""
    lang: LanguageCode = "ur" if language == "ur" else "en"
    raw_bytes = await audio.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recorded audio file is empty.",
        )
    if len(raw_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio clip exceeds 10 MB limit.",
        )

    base_mime = (audio.content_type or "audio/webm").lower().split(";")[0].strip()
    if base_mime == "video/webm":
        base_mime = "audio/webm"
    if base_mime not in ALLOWED_AUDIO_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported audio format '{base_mime}'.",
        )

    try:
        transcript, model_used = gemini_service.transcribe_audio(
            audio_bytes=raw_bytes,
            mime_type=base_mime,
            language=lang,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return AudioTranscribeResponse(
        transcript=transcript,
        language=lang,
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.post("/ask", response_model=VoiceAskResponse)
async def ask_voice_assistant(
    question: str = Form(...),
    language: str = Form("en"),
    pakistani_context: bool = Form(True),
    history_context: str = Form(""),
    image: UploadFile | None = File(None),
) -> VoiceAskResponse:
    cleaned_question = question.strip()
    if not cleaned_question:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please speak or type a question for RaahAI.",
        )

    resolved = detect_preferred_language(cleaned_question, "ur" if language == "ur" else "en")
    lang: LanguageCode = "ur" if resolved == "ur" else "en"
    image_bytes: bytes | None = None
    mime_type = "image/jpeg"

    if image is not None and image.filename:
        image_bytes, mime_type = await validate_and_prepare_image(image)

    try:
        answer, model_used = gemini_service.ask_voice_assistant(
            question=cleaned_question,
            language=lang,
            pakistani_context=pakistani_context,
            history_context=history_context,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    except GeminiConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    spoken = clean_for_speech(answer)
    add_history_if_enabled(mode="voice", language=lang, summary=answer, query=cleaned_question)

    return VoiceAskResponse(
        language=lang,
        question=cleaned_question,
        answer=answer,
        spoken_text=spoken,
        safety_notice=safety_disclaimer("voice", lang),
        model_used=model_used,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/tts")
async def synthesize_tts_audio(
    text: str = Query(..., min_length=1, max_length=1500),
    lang: str = Query("ur"),
):
    """Synthesize spoken MP3 audio (especially reliable for Urdu on devices without local Urdu voices)."""
    tts_lang = "ur" if lang == "ur" else "en"
    cleaned = clean_for_speech(text)[:1000]
    if not cleaned:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Text is empty.")

    buf = io.BytesIO()
    try:
        gTTS(text=cleaned, lang=tts_lang, slow=False).write_to_fp(buf)
        buf.seek(0)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Text-to-speech synthesis failed: {exc}",
        ) from exc

    return StreamingResponse(
        buf,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )
