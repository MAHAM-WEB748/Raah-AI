"""Automated API tests for RaahAI backend."""

import io
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import settings
from app.main import app


def _make_test_jpeg() -> bytes:
    img = Image.new("RGB", (320, 240), color=(24, 90, 160))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "sqlite_db_path", str(tmp_path / "test_raah.db"))
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["app"] == "RaahAI"
    assert "gemini_configured" in data


def test_preferences_and_history_privacy(client: TestClient):
    res = client.get("/api/preferences")
    assert res.status_code == 200
    prefs = res.json()
    assert prefs["language"] == "en"
    assert prefs["save_history"] is False

    updated = {
        **prefs,
        "language": "ur",
        "high_contrast": True,
        "save_history": True,
    }
    put_res = client.put("/api/preferences", json=updated)
    assert put_res.status_code == 200
    assert put_res.json()["language"] == "ur"
    assert put_res.json()["high_contrast"] is True

    del_res = client.delete("/api/history")
    assert del_res.status_code == 200


def test_rejects_invalid_image_file(client: TestClient):
    res = client.post(
        "/api/vision/describe",
        files={"image": ("bad.jpg", b"not-an-image", "image/jpeg")},
        data={"language": "en", "pakistani_context": "true"},
    )
    assert res.status_code == 400
    assert "Invalid or corrupted" in res.json()["detail"]


def test_missing_api_key_returns_clear_503(client: TestClient, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "")
    jpeg = _make_test_jpeg()
    res = client.post(
        "/api/vision/describe",
        files={"image": ("scene.jpg", jpeg, "image/jpeg")},
        data={"language": "en", "pakistani_context": "true"},
    )
    assert res.status_code == 503
    assert "GEMINI_API_KEY" in res.json()["detail"]


def test_scene_describe_with_gemini_mock(client: TestClient):
    jpeg = _make_test_jpeg()
    with patch(
        "app.routes.vision.gemini_service.describe_scene",
        return_value=("There is a wooden table in the center with a water bottle on the right.", "gemini-2.5-flash"),
    ):
        res = client.post(
            "/api/vision/describe",
            files={"image": ("scene.jpg", jpeg, "image/jpeg")},
            data={"language": "en", "pakistani_context": "true"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "scene"
    assert "water bottle" in data["summary"]
    assert "RaahAI" in data["safety_notice"]


def test_ocr_read_urdu_and_english(client: TestClient):
    jpeg = _make_test_jpeg()
    with patch(
        "app.routes.ocr.gemini_service.read_text_ocr",
        return_value=(
            {
                "extracted_text": "Panadol 500mg - پیناڈول",
                "explanation": "یہ پیناڈول 500 ملی گرام کی دوا کا پیکٹ ہے۔",
                "detected_languages": ["English", "Urdu"],
            },
            "gemini-2.5-flash",
        ),
    ):
        res = client.post(
            "/api/ocr/read",
            files={"image": ("med.jpg", jpeg, "image/jpeg")},
            data={"language": "ur", "pakistani_context": "true"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["language"] == "ur"
    assert "Panadol" in data["extracted_text"]
    assert "Urdu" in data["detected_languages"]


def test_currency_recognize_includes_disclaimer(client: TestClient):
    jpeg = _make_test_jpeg()
    with patch(
        "app.routes.currency.gemini_service.recognize_currency",
        return_value=(
            {
                "denomination": "PKR 500",
                "currency_name": "Pakistani 500 Rupee Note",
                "description": "Greenish banknote showing 500 numerals.",
                "confidence_note": "Clear front view.",
            },
            "gemini-2.5-flash",
        ),
    ):
        res = client.post(
            "/api/currency/recognize",
            files={"image": ("note.jpg", jpeg, "image/jpeg")},
            data={"language": "en"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["denomination"] == "PKR 500"
    assert "authenticate" in data["disclaimer"].lower()


def test_voice_ask_without_image(client: TestClient):
    with patch(
        "app.routes.voice.gemini_service.ask_voice_assistant",
        return_value=("It appears on the table, slightly towards the right side.", "gemini-2.5-flash"),
    ):
        res = client.post(
            "/api/voice/ask",
            data={"question": "Where is the water bottle?", "language": "en", "pakistani_context": "true"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["question"] == "Where is the water bottle?"
    assert "right side" in data["answer"]


def test_safety_hazard_scan_with_gemini_mock(client: TestClient):
    jpeg = _make_test_jpeg()
    with patch(
        "app.routes.vision.gemini_service.scan_safety_hazards",
        return_value=("There appears to be a chair slightly to the right. Please use your white cane.", "gemini-2.5-flash"),
    ):
        res = client.post(
            "/api/vision/safety",
            files={"image": ("path.jpg", jpeg, "image/jpeg")},
            data={"language": "en", "pakistani_context": "true"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "safety"
    assert "white cane" in data["summary"].lower()


def test_color_helper_with_gemini_mock(client: TestClient):
    jpeg = _make_test_jpeg()
    with patch(
        "app.routes.vision.gemini_service.identify_colors",
        return_value=("The shirt appears navy blue with thin white stripes.", "gemini-2.5-flash"),
    ):
        res = client.post(
            "/api/vision/colors",
            files={"image": ("shirt.jpg", jpeg, "image/jpeg")},
            data={"language": "en"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "colors"
    assert "navy blue" in data["summary"].lower()


def test_voice_transcribe_with_gemini_mock(client: TestClient):
    with patch(
        "app.routes.voice.gemini_service.transcribe_audio",
        return_value=("Describe my surroundings", "gemini-2.5-flash"),
    ):
        res = client.post(
            "/api/voice/transcribe",
            files={"audio": ("cmd.webm", b"fake-webm-bytes", "audio/webm;codecs=opus")},
            data={"language": "en"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["transcript"] == "Describe my surroundings"
