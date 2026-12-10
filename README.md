# RaahAI — Your AI-Powered Vision Companion

**See the World Through AI.**

RaahAI is an AI-powered accessibility and vision assistant designed primarily for blind, low-vision, elderly, and print-impaired users in Pakistan. Built with **React + Vite + Tailwind CSS**, **FastAPI**, and the official **Google Gen AI SDK (`google-genai`)**, RaahAI helps users understand their surroundings, read Urdu & English printed text, identify objects, recognize Pakistani banknotes, and converse naturally using voice in English and Urdu.

---

## Implemented Features

1. **AI Scene Understanding (`POST /api/vision/describe`)**
   - Captures surroundings via camera or photo upload (`Describe My Surroundings` button).
   - Explains visible objects, relative positions in the frame, people present, environmental details, and potential obstacles/safety concerns in simple spoken-friendly language.
2. **Smart OCR — Read Anything (`POST /api/ocr/read`)**
   - Extracts Urdu and English text from medicine labels, books, menus, notices, and signboards.
   - Returns both extracted text and a simple spoken explanation with detected languages and Repeat / Read Aloud controls.
3. **Object Recognition (`POST /api/vision/objects`)**
   - Answers targeted visual questions (e.g., *"What is in front of me?"*, *"Where is the chair?"*, *"Is there a staircase?"*) without fabricating exact distances.
4. **Pakistani Currency Recognition (`POST /api/currency/recognize`)**
   - Identifies visible Pakistani Rupee (PKR) denominations and includes an explicit disclaimer that image-based identification cannot verify authenticity.
5. **Voice Assistant — Talk to RaahAI (`POST /api/voice/ask`)**
   - Conversational interface using browser Web Speech API (`SpeechRecognition` for `en-US` and `ur-PK`) + `SpeechSynthesis` TTS, plus keyboard text fallback and quick-ask prompts.
6. **Pakistani Environment Mode**
   - Toggleable context hint for Pakistani shops, Urdu signboards, local medicine packaging, rickshaws, and everyday scenes (strictly grounded in visual evidence).
7. **Blind Hands-Free Voice Control Mode (`/handsfree` view)**
   - Complete voice-driven control over the entire app in English and Urdu: *"Start camera"*, *"Take photo"*, *"Describe surroundings"*, *"Read text"*, *"Check currency"*, *"Safety check"*, *"What color is this?"*, *"Repeat"*, *"Stop speaking"*, *"Switch to Urdu/English"*, plus conversational fallback.
   - Includes **Auto-Listen Loop**, **Web Audio sound cues** (listening chime, shutter snap, thinking ping, success/error tones), and `Spacebar` push-to-talk + `Alt+1..6` page shortcuts.
8. **Safety & Hazard Scan (`POST /api/vision/safety`) & Color Helper (`POST /api/vision/colors`)**
   - Rapid hazard scan prioritizing obstacles, stairs, vehicles, and uneven paths (with white-cane safety reminders).
   - Color & clothing helper describing dominant colors, patterns, and lighting caveats.
9. **Accessibility-First UI & Serverless-Ready Persistence**
   - High-Contrast mode, Large-Text mode, Auto-Speak toggle, adjustable Speech Rate, screen-reader landmarks, keyboard navigation, and an always-visible **Emergency Stop Speech** button (`Escape`).
   - Supports **Upstash Redis REST**, **PostgreSQL**, or **local SQLite** (with automatic `/tmp` fallback on Vercel serverless) for preferences and optional opt-in text summaries. **Camera images are never stored permanently.**
10. **Parkinson's-Friendly Accessibility Mode (`/parkinsons` view)**
    - Extra-large spaced touch targets, reduced motion, high focus contrast, large Start/Stop/Repeat voice controls, Slower/Normal/Faster speech speed presets, and non-diagnostic accessibility notice.
11. **Medicine Reading & Reference Assistant (`POST /api/medicine/analyze`)**
    - Reads medicine packaging via camera/OCR and answers medicine questions, separating packaging text read from general reference info with confidence warnings and doctor/pharmacist disclaimers.
12. **Live Currency Converter (`POST /api/currency/convert`, `GET /api/currency/rates`)**
    - Converts USD, PKR, GBP, EUR, SAR, AED (and more) using live exchange rates from `open.er-api.com` with timestamps and voice/text support.

---

## Project Structure

```text
raah-ai/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── .env
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models/
│   │   │   └── schemas.py
│   │   ├── routes/
│   │   │   ├── health.py
│   │   │   ├── vision.py
│   │   │   ├── ocr.py
│   │   │   ├── currency.py
│   │   │   ├── voice.py
│   │   │   └── preferences.py
│   │   ├── services/
│   │   │   ├── gemini_service.py
│   │   │   └── speech_service.py
│   │   └── utils/
│   │       ├── image_utils.py
│   │       └── prompts.py
│   └── tests/
│       └── test_api.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── components/
        │   ├── CameraPanel.jsx
        │   ├── Navbar.jsx
        │   └── ResponsePanel.jsx
        ├── pages/
        │   ├── LandingPage.jsx
        │   ├── DashboardPage.jsx
        │   ├── CameraPage.jsx
        │   ├── VoicePage.jsx
        │   └── AboutPage.jsx
        ├── services/
        │   ├── api.js
        │   └── speech.js
        └── utils/
            └── sampleScenarios.js
```

---

## Gemini API Configuration

1. Obtain a Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Open `backend/.env` (created from `backend/.env.example`) and set:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. **Security**: Never commit `backend/.env` or expose the key in `frontend/`. If `GEMINI_API_KEY` is missing, RaahAI returns a clear `503` configuration error instead of crashing.
4. At runtime, `GeminiService.resolve_model()` checks available models via `client.models.list()` in the official `google-genai` SDK and selects a supported multimodal model.

---

## Installation & Running the Project

### 1. Backend Setup (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Backend API docs will be available at `http://127.0.0.1:8000/docs` and health check at `http://127.0.0.1:8000/api/health`.

### 2. Frontend Setup (React + Vite)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in Chrome or Edge (recommended for best Web Speech API & Urdu voice support).

---

## Testing Instructions

### Backend Automated Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build Check
```powershell
cd frontend
npm run build
```

---

## Hackathon Demo Script (2-3 Minutes)

1. **Landing Page**: Show *"See the World Through AI"*, toggle `EN / اردو`, High Contrast, and Large Text in the top bar to demonstrate accessibility-first engineering.
2. **Dashboard — Live Scene & Pakistani Context**: Click **Start Experience**. Point the camera (or load the *Room Table & Objects* sample image) and click **Describe My Surroundings**. Point out the live Gemini response, automatic speech playback, and the emergency **Stop Speech** button (`Escape`).
3. **Smart Urdu/English OCR**: Load the *Pakistani Medicine Box* sample (or hold a real medicine pack up to the camera), switch to **اردو (Urdu)** if desired, and click **Read Text** to hear both extracted text and a simple explanation.
4. **Pakistani Currency Mode**: Load the *PKR 500 Banknote Card* (or show a real note) and click **Pakistani Currency** to highlight the denomination readout plus the honest authentication disclaimer.
5. **Conversational Voice Assistant**: Click **Talk to RaahAI**, tap the microphone (or click *"Where is the water bottle?"*), and demonstrate contextual follow-up Q&A over the captured image.

---

## Known Limitations & Safety Notice

- **Assistive Tool Only**: RaahAI does not replace a white cane, guide dog, or human assistance, and never issues autonomous street-crossing commands.
- **Browser Speech Support**: `SpeechRecognition` works best in Chromium browsers (Chrome / Edge); a keyboard text fallback is always provided. Urdu `SpeechSynthesis` voice quality depends on the OS/browser voice pack installed.
- **Currency Authentication**: Visual AI cannot detect counterfeit currency; users should verify high-value transactions independently.
