"""Live currency exchange rate service for RaahAI."""

import re
import time
from typing import Any

import httpx

from app.config import settings


class CurrencyServiceError(Exception):
    """Raised when live exchange-rate lookup fails."""


class CurrencyValidationError(Exception):
    """Raised when currency input or codes are invalid or unsupported."""


SUPPORTED_CURRENCIES: dict[str, str] = {
    "USD": "US Dollar",
    "PKR": "Pakistani Rupee",
    "GBP": "British Pound",
    "EUR": "Euro",
    "SAR": "Saudi Riyal",
    "AED": "UAE Dirham",
    "CAD": "Canadian Dollar",
    "AUD": "Australian Dollar",
    "CNY": "Chinese Yuan",
    "INR": "Indian Rupee",
    "TRY": "Turkish Lira",
    "KWD": "Kuwaiti Dinar",
    "QAR": "Qatari Riyal",
    "OMR": "Omani Rial",
}

CURRENCY_ALIASES: dict[str, str] = {
    "usd": "USD",
    "dollar": "USD",
    "dollars": "USD",
    "$": "USD",
    "ڈالر": "USD",
    "pkr": "PKR",
    "rupee": "PKR",
    "rupees": "PKR",
    "rupay": "PKR",
    "rupai": "PKR",
    "rs": "PKR",
    "pakistani rupee": "PKR",
    "روپے": "PKR",
    "روپیہ": "PKR",
    "gbp": "GBP",
    "pound": "GBP",
    "pounds": "GBP",
    "sterling": "GBP",
    "£": "GBP",
    "پاؤنڈ": "GBP",
    "eur": "EUR",
    "euro": "EUR",
    "euros": "EUR",
    "€": "EUR",
    "یورو": "EUR",
    "sar": "SAR",
    "riyal": "SAR",
    "riyals": "SAR",
    "saudi riyal": "SAR",
    "ریال": "SAR",
    "aed": "AED",
    "dirham": "AED",
    "dirhams": "AED",
    "uae dirham": "AED",
    "درہم": "AED",
    "cad": "CAD",
    "aud": "AUD",
    "cny": "CNY",
    "inr": "INR",
    "try": "TRY",
    "kwd": "KWD",
    "qar": "QAR",
    "omr": "OMR",
}

_RATE_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 600.0


def normalize_currency_code(raw: str | None) -> str:
    if not raw:
        raise CurrencyValidationError("Currency code is required.")
    cleaned = raw.strip().lower()
    if cleaned in CURRENCY_ALIASES:
        return CURRENCY_ALIASES[cleaned]
    upper = cleaned.upper()
    if upper in SUPPORTED_CURRENCIES:
        return upper
    raise CurrencyValidationError(
        f"Unsupported currency '{raw}'. Supported major currencies include USD, PKR, GBP, EUR, SAR, AED."
    )


def parse_conversion_query(query: str) -> tuple[float, str, str]:
    """
    Parse natural English, Roman Urdu, or Urdu currency conversion text, e.g.:
    - 'Convert 100 USD to PKR'
    - '5000 PKR in USD'
    - '100 dollar kitne rupay'
    - 'USD to PKR'
    """
    text = (query or "").strip()
    if not text:
        raise CurrencyValidationError("Please enter an amount and currencies (e.g., '100 USD to PKR').")

    lower = text.lower().replace(",", "")
    # Extract first numeric amount if present, otherwise default to 1.0 (rate inquiry)
    num_match = re.search(r"(\d+(?:\.\d+)?)", lower)
    amount = float(num_match.group(1)) if num_match else 1.0
    if amount <= 0:
        raise CurrencyValidationError("Amount must be greater than zero.")

    # Find currency mentions in order of appearance
    alias_keys = sorted(CURRENCY_ALIASES.keys(), key=len, reverse=True)
    matches: list[tuple[int, str]] = []
    for key in alias_keys:
        if key in {"$","£","€"}:
            idx = lower.find(key)
            if idx != -1:
                matches.append((idx, CURRENCY_ALIASES[key]))
            continue
        pattern = (
            re.escape(key)
            if any("\u0600" <= ch <= "\u06ff" for ch in key)
            else rf"\b{re.escape(key)}\b"
        )
        for m in re.finditer(pattern, lower):
            matches.append((m.start(), CURRENCY_ALIASES[key]))

    matches.sort(key=lambda pair: pair[0])
    ordered_codes: list[str] = []
    for _, code in matches:
        if not ordered_codes or ordered_codes[-1] != code:
            ordered_codes.append(code)

    if len(ordered_codes) >= 2:
        return amount, ordered_codes[0], ordered_codes[1]
    if len(ordered_codes) == 1:
        source = ordered_codes[0]
        target = "PKR" if source != "PKR" else "USD"
        return amount, source, target

    raise CurrencyValidationError(
        "Could not identify currencies in your request. Please specify currencies such as USD, PKR, GBP, EUR, SAR, or AED."
    )


def fetch_exchange_rates(base_currency: str) -> dict[str, Any]:
    """Fetch live exchange rates from open.er-api.com (or configured ExchangeRate-API key)."""
    base = normalize_currency_code(base_currency)
    now = time.time()
    cached = _RATE_CACHE.get(base)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    if settings.exchange_rate_api_key.strip():
        url = f"https://v6.exchangerate-api.com/v6/{settings.exchange_rate_api_key.strip()}/latest/{base}"
        source_name = "ExchangeRate-API v6"
    else:
        base_url = settings.exchange_rate_api_url.rstrip("/")
        url = f"{base_url}/{base}"
        source_name = "ExchangeRate-API (open.er-api.com)"

    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(url)
            res.raise_for_status()
            payload = res.json()
    except httpx.HTTPError as exc:
        raise CurrencyServiceError(
            "Unable to reach live exchange-rate service right now. Please try again shortly."
        ) from exc

    rates = payload.get("rates") or payload.get("conversion_rates")
    if payload.get("result") == "error" or not isinstance(rates, dict):
        err_type = payload.get("error-type") or "unexpected response"
        raise CurrencyServiceError(f"Exchange-rate provider error: {err_type}.")

    data = {
        "base": base,
        "rates": {k: float(v) for k, v in rates.items() if isinstance(v, (int, float))},
        "last_updated": str(
            payload.get("time_last_update_utc") or payload.get("date") or "Live UTC"
        ),
        "source": source_name,
    }
    _RATE_CACHE[base] = (now, data)
    return data


def convert_currency(
    amount: float,
    from_currency: str,
    to_currency: str,
) -> dict[str, Any]:
    if amount <= 0:
        raise CurrencyValidationError("Amount must be greater than zero.")
    src = normalize_currency_code(from_currency)
    dst = normalize_currency_code(to_currency)

    rate_data = fetch_exchange_rates(src)
    rates = rate_data["rates"]
    if dst not in rates:
        raise CurrencyValidationError(
            f"Exchange rate from {src} to {dst} is currently unavailable."
        )

    rate = float(rates[dst])
    converted = round(amount * rate, 2)
    return {
        "amount": round(amount, 2),
        "from_currency": src,
        "to_currency": dst,
        "exchange_rate": rate,
        "converted_amount": converted,
        "last_updated": rate_data["last_updated"],
        "source": rate_data["source"],
    }
