"""Speech text normalization helpers for clean Text-to-Speech output."""

import re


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
        return (
            "حفاظتی اطلاع: راہ اے آئی صرف ایک معاون آلہ ہے، یہ سفید چھڑی یا انسانی مدد کا متبادل نہیں۔ سڑک، سیڑھیوں یا خطرات کے قریب احتیاط کریں۔"
        )

    if mode == "currency":
        return (
            "Important: Image-based currency recognition can be uncertain and cannot authenticate banknotes. "
            "Please verify important transactions independently."
        )
    return (
        "Safety Note: RaahAI is an assistive information tool and does not replace a white cane, "
        "mobility aid, or human assistance."
    )
