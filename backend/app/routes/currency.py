"""Pakistani banknote recognition and live currency conversion endpoints."""

from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.database import add_history_if_enabled
from app.models.schemas import (
    CurrencyConvertRequest,
    CurrencyConvertResponse,
    CurrencyRatesResponse,
    CurrencyResponse,
    LanguageCode,
)
from app.services.currency_service import (
    SUPPORTED_CURRENCIES,
    CurrencyServiceError,
    CurrencyValidationError,
    convert_currency,
    fetch_exchange_rates,
    parse_conversion_query,
)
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


@router.post("/convert", response_model=CurrencyConvertResponse)
async def convert_currency_endpoint(payload: CurrencyConvertRequest) -> CurrencyConvertResponse:
    lang: LanguageCode = "ur" if payload.language == "ur" else "en"

    try:
        if payload.query and payload.query.strip():
            amount, from_code, to_code = parse_conversion_query(payload.query)
        else:
            if payload.amount is None or not payload.from_currency or not payload.to_currency:
                raise CurrencyValidationError(
                    "Provide either a query (e.g. '100 USD to PKR') or amount, from_currency, and to_currency."
                )
            amount = payload.amount
            from_code = payload.from_currency
            to_code = payload.to_currency

        result = convert_currency(amount=amount, from_currency=from_code, to_currency=to_code)
    except CurrencyValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurrencyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    if lang == "ur":
        summary = (
            f"{result['amount']:g} {result['from_currency']} تقریباً {result['converted_amount']:,.2f} {result['to_currency']} کے برابر ہیں۔ "
            f"موجودہ شرح تبادلہ: 1 {result['from_currency']} = {result['exchange_rate']:.4f} {result['to_currency']}۔"
        )
    else:
        summary = (
            f"{result['amount']:g} {result['from_currency']} equals {result['converted_amount']:,.2f} {result['to_currency']}. "
            f"Exchange rate: 1 {result['from_currency']} = {result['exchange_rate']:.4f} {result['to_currency']}."
        )

    spoken = clean_for_speech(summary)
    add_history_if_enabled(mode="currency_convert", language=lang, summary=summary)

    return CurrencyConvertResponse(
        language=lang,
        amount=result["amount"],
        from_currency=result["from_currency"],
        to_currency=result["to_currency"],
        exchange_rate=result["exchange_rate"],
        converted_amount=result["converted_amount"],
        last_updated=result["last_updated"],
        source=result["source"],
        summary=summary,
        spoken_text=spoken,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/rates", response_model=CurrencyRatesResponse)
async def get_major_rates(base: str = "USD") -> CurrencyRatesResponse:
    try:
        data = fetch_exchange_rates(base)
    except CurrencyValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except CurrencyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    major_rates = {
        code: data["rates"][code]
        for code in SUPPORTED_CURRENCIES
        if code in data["rates"]
    }
    return CurrencyRatesResponse(
        base_currency=data["base"],
        last_updated=data["last_updated"],
        source=data["source"],
        rates=major_rates,
    )
