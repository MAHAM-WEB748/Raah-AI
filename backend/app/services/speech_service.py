"""Speech text normalization and language auto-detection helpers."""

import re


ROMAN_URDU_MARKERS = {
    "kya",
    "batao",
    "batayen",
    "bataen",
    "parho",
    "padho",
    "dawai",
    "dawa",
    "kitne",
    "kitna",
    "rupay",
    "samne",
    "kahan",
    "mujhe",
    "mera",
    "meri",
    "mere",
    "mahol",
    "mahaul",
    "tasveer",
    "tasweer",
    "kholo",
    "karo",
    "liye",
    "konsi",
    "kaun",
    "hai",
    "hain",
    "mein",
}


def detect_preferred_language(text: str, explicit_lang: str) -> str:
    """Honor explicit 'ur', or auto-detect Urdu script / Roman Urdu user queries."""
    if explicit_lang == "ur":
        return "ur"
    raw = (text or "").strip()
    if not raw:
        return "en"
    if re.search(r"[\u0600-\u06FF]", raw):
        return "ur"
    words = set(re.findall(r"[a-z]+", raw.lower()))
    if len(words & ROMAN_URDU_MARKERS) >= 2 or bool(
        words & {"batao", "parho", "dawai", "mahol", "mahaul", "tasveer", "kitne", "kholo"}
    ):
        return "ur"
    return "en"


def clean_for_speech(text: str) -> str:
    """Strip markdown symbols and normalize whitespace so TTS speaks naturally."""
    if not text:
        return ""
    cleaned = re.sub(r"[*_`#>]+", "", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def safety_disclaimer(mode: str, language: str) -> str:
    """Return an honest, responsible AI safety disclaimer in English or Urdu."""
    if language == "ur":
        if mode == "currency":
            return (
                "نوٹ: تصویر کی بنیاد پر کرنسی کی شناخت سو فیصد یقینی نہیں ہوتی اور یہ اصلی یا جعلی نوٹ کی تصدیق نہیں کرتی۔ اہم لین دین میں خود یا کسی قابلِ اعتماد فرد سے تصدیق ضرور کریں۔"
            )
        if mode == "medicine":
            return (
                "طبی انتباہ: راہ اے آئی صرف ڈبے کی تحریر پڑھنے اور عمومی معلومات کے لیے ہے۔ یہ ڈاکٹر یا فارماسسٹ کا متبادل نہیں۔ دوا شروع کرنے، بند کرنے یا مقدار بدلنے سے پہلے ڈاکٹر سے مشورہ کریں۔"
            )
        return (
            "حفاظتی اطلاع: راہ اے آئی صرف ایک معاون آلہ ہے، یہ سفید چھڑی یا انسانی مدد کا متبادل نہیں۔ سڑک، سیڑھیوں یا خطرات کے قریب احتیاط کریں۔"
        )

    if mode == "currency":
        return (
            "Important: Image-based currency recognition can be uncertain and cannot authenticate banknotes. "
            "Please verify important transactions independently."
        )
    if mode == "medicine":
        return (
            "Medical Disclaimer: RaahAI provides assistive reading and general reference info only. "
            "It is NOT a substitute for a qualified doctor or pharmacist. Never start, stop, or change a dose based only on AI output."
        )
    return (
        "Safety Note: RaahAI is an assistive information tool and does not replace a white cane, "
        "mobility aid, or human assistance."
    )
