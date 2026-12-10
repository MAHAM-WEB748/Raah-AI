"""Centralized Google Gemini SDK service for RaahAI."""

import json
import logging
from typing import Any

from google import genai
from google.genai import types

from app.config import settings
from app.utils.prompts import (
    build_color_prompt,
    build_currency_prompt,
    build_medicine_prompt,
    build_object_prompt,
    build_ocr_prompt,
    build_safety_prompt,
    build_scene_prompt,
    build_voice_prompt,
)

logger = logging.getLogger(__name__)


class GeminiConfigError(Exception):
    """Raised when Gemini API key is missing or invalid."""


class GeminiServiceError(Exception):
    """Raised when Gemini API fails to generate a response."""


class GeminiService:
    """Centralized wrapper around the official google-genai SDK."""

    PREFERRED_MODELS = (
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
    )

    def __init__(self) -> None:
        self._client: genai.Client | None = None
        self._resolved_model: str | None = None
        self._cached_key: str | None = None

    def _get_client(self) -> genai.Client:
        api_key = (settings.gemini_api_key or "").strip()
        if not settings.is_gemini_configured:
            raise GeminiConfigError(
                "Gemini API key is not configured. Please add GEMINI_API_KEY to backend/.env and restart the backend."
            )
        if self._client is None or self._cached_key != api_key:
            self._client = genai.Client(api_key=api_key)
            self._cached_key = api_key
            self._resolved_model = None
        return self._client

    def resolve_model(self) -> str:
        """
        Inspect available models via the official SDK and choose a supported
        multimodal Gemini model rather than blindly assuming one.
        """
        if self._resolved_model:
            return self._resolved_model

        client = self._get_client()
        candidates: list[str] = []
        if settings.gemini_model:
            candidates.append(settings.gemini_model.strip())
        for m in self.PREFERRED_MODELS:
            if m not in candidates:
                candidates.append(m)

        try:
            available_names: set[str] = set()
            for model in client.models.list():
                name = getattr(model, "name", "") or ""
                short_name = name.removeprefix("models/")
                supported = getattr(model, "supported_actions", None) or []
                if not supported or "generateContent" in supported:
                    available_names.add(short_name)

            for candidate in candidates:
                if candidate in available_names:
                    self._resolved_model = candidate
                    return candidate

            # Fallback to any available gemini flash/pro model supporting generateContent
            for name in sorted(available_names):
                if "gemini" in name and ("flash" in name or "pro" in name) and "tts" not in name and "image" not in name:
                    self._resolved_model = name
                    return name
        except Exception as exc:
            logger.warning("Could not list Gemini models dynamically, using configured default: %s", exc)

        self._resolved_model = candidates[0]
        return self._resolved_model

    def _generate(
        self,
        contents: list[Any],
        response_mime_type: str | None = None,
    ) -> tuple[str, str]:
        client = self._get_client()
        model_name = self.resolve_model()

        config_kwargs: dict[str, Any] = {"temperature": 0.3}
        if response_mime_type:
            config_kwargs["response_mime_type"] = response_mime_type

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(**config_kwargs),
            )
            text = (response.text or "").strip()
            if not text:
                raise GeminiServiceError("Gemini returned an empty response. Please try again.")
            return text, model_name
        except GeminiConfigError:
            raise
        except Exception as exc:
            err_msg = str(exc)
            if "API_KEY_INVALID" in err_msg or "API key not valid" in err_msg:
                raise GeminiConfigError(
                    "The configured Gemini API key appears invalid. Please verify GEMINI_API_KEY in backend/.env."
                ) from exc
            raise GeminiServiceError(f"Gemini request failed: {err_msg}") from exc

    @staticmethod
    def _image_part(image_bytes: bytes, mime_type: str) -> types.Part:
        return types.Part.from_bytes(data=image_bytes, mime_type=mime_type)

    def describe_scene(
        self,
        image_bytes: bytes,
        mime_type: str,
        language: str,
        pakistani_context: bool,
    ) -> tuple[str, str]:
        prompt = build_scene_prompt(language=language, pakistani_context=pakistani_context)
        return self._generate([prompt, self._image_part(image_bytes, mime_type)])

    def recognize_objects(
        self,
        image_bytes: bytes,
        mime_type: str,
        question: str,
        language: str,
        pakistani_context: bool,
    ) -> tuple[str, str]:
        prompt = build_object_prompt(
            question=question,
            language=language,
            pakistani_context=pakistani_context,
        )
        return self._generate([prompt, self._image_part(image_bytes, mime_type)])

    def read_text_ocr(
        self,
        image_bytes: bytes,
        mime_type: str,
        language: str,
        pakistani_context: bool,
    ) -> tuple[dict[str, Any], str]:
        prompt = build_ocr_prompt(language=language, pakistani_context=pakistani_context)
        raw, model_used = self._generate(
            [prompt, self._image_part(image_bytes, mime_type)],
            response_mime_type="application/json",
        )
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {
                "extracted_text": raw,
                "explanation": raw,
                "detected_languages": ["Urdu" if language == "ur" else "English"],
            }
        return {
            "extracted_text": str(parsed.get("extracted_text", "")).strip() or "No readable text detected.",
            "explanation": str(parsed.get("explanation", "")).strip() or raw,
            "detected_languages": parsed.get("detected_languages") or ["English"],
        }, model_used

    def recognize_currency(
        self,
        image_bytes: bytes,
        mime_type: str,
        language: str,
    ) -> tuple[dict[str, Any], str]:
        prompt = build_currency_prompt(language=language)
        raw, model_used = self._generate(
            [prompt, self._image_part(image_bytes, mime_type)],
            response_mime_type="application/json",
        )
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {
                "denomination": "Unclear",
                "currency_name": "Pakistani Rupee",
                "description": raw,
                "confidence_note": "Could not parse structured currency fields.",
            }
        return {
            "denomination": str(parsed.get("denomination", "Unclear")).strip(),
            "currency_name": str(parsed.get("currency_name", "Pakistani Rupee")).strip(),
            "description": str(parsed.get("description", raw)).strip(),
            "confidence_note": str(parsed.get("confidence_note", "")).strip(),
        }, model_used

    def ask_voice_assistant(
        self,
        question: str,
        language: str,
        pakistani_context: bool,
        history_context: str = "",
        image_bytes: bytes | None = None,
        mime_type: str = "image/jpeg",
    ) -> tuple[str, str]:
        prompt = build_voice_prompt(
            question=question,
            language=language,
            pakistani_context=pakistani_context,
            history_context=history_context,
        )
        contents: list[Any] = [prompt]
        if image_bytes:
            contents.append(self._image_part(image_bytes, mime_type))
        return self._generate(contents)

    def scan_safety_hazards(
        self,
        image_bytes: bytes,
        mime_type: str,
        language: str,
        pakistani_context: bool,
    ) -> tuple[str, str]:
        prompt = build_safety_prompt(language=language, pakistani_context=pakistani_context)
        return self._generate([prompt, self._image_part(image_bytes, mime_type)])

    def identify_colors(
        self,
        image_bytes: bytes,
        mime_type: str,
        language: str,
    ) -> tuple[str, str]:
        prompt = build_color_prompt(language=language)
        return self._generate([prompt, self._image_part(image_bytes, mime_type)])

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        mime_type: str,
        language: str,
    ) -> tuple[str, str]:
        lang_hint = "Urdu (اردو) or English" if language == "ur" else "English or Urdu (اردو)"
        prompt = (
            f"Listen to this short voice command or question in {lang_hint}. "
            "Transcribe ONLY the exact spoken words cleanly without quotes, labels, or commentary. "
            "If the audio is silent or unintelligible, reply with exactly: [NO_SPEECH]"
        )
        raw, model_used = self._generate(
            [prompt, types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)]
        )
        cleaned = raw.strip().strip('"').strip("'")
        if cleaned == "[NO_SPEECH]":
            return "", model_used
        return cleaned, model_used

    def analyze_medicine(
        self,
        language: str,
        pakistani_context: bool,
        query: str = "",
        image_bytes: bytes | None = None,
        mime_type: str = "image/jpeg",
    ) -> tuple[dict[str, Any], str]:
        prompt = build_medicine_prompt(
            query=query,
            language=language,
            pakistani_context=pakistani_context,
            has_image=bool(image_bytes),
        )
        contents: list[Any] = [prompt]
        if image_bytes:
            contents.append(self._image_part(image_bytes, mime_type))

        raw, model_used = self._generate(
            contents,
            response_mime_type="application/json",
        )
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {
                "medicine_name": "Unclear / Unidentified",
                "confidence": "uncertain",
                "package_text_read": "No legible packaging text confirmed." if image_bytes else "No packaging image provided.",
                "general_purpose": raw,
                "warnings": "Could not parse structured medicine fields; please verify with a pharmacist or doctor.",
            }

        conf = str(parsed.get("confidence", "uncertain")).lower().strip()
        if conf not in {"high", "medium", "low", "uncertain"}:
            conf = "uncertain"

        return {
            "medicine_name": str(parsed.get("medicine_name", "Unclear / Unidentified")).strip(),
            "confidence": conf,
            "package_text_read": str(parsed.get("package_text_read", "")).strip() or "No packaging text read.",
            "general_purpose": str(parsed.get("general_purpose", "")).strip() or "Unable to confirm medicine purpose reliably.",
            "warnings": str(parsed.get("warnings", "")).strip(),
        }, model_used


gemini_service = GeminiService()
