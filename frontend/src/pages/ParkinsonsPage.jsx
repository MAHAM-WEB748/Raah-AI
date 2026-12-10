import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Camera,
  Contrast,
  Eye,
  Languages,
  Mic,
  MicOff,
  Pill,
  RotateCw,
  Send,
  ShieldAlert,
  Square,
  Type,
  Upload,
  VideoOff,
  Volume2,
} from 'lucide-react';
import {
  analyzeMedicine,
  askVoiceAssistant,
  convertCurrency,
  describeSurroundings,
  identifyColors,
  readTextOCR,
  recognizeCurrency,
  scanSafetyHazards,
  transcribeVoiceAudio,
} from '../services/api';
import {
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  startGeminiAudioRecorder,
  startSpeechRecognition,
} from '../services/speech';
import { createSampleImageFile, SAMPLE_SCENARIOS } from '../utils/sampleScenarios';
import { parseVoiceCommand } from '../utils/voiceCommands';

const MAJOR_CURRENCIES = ['USD', 'PKR', 'GBP', 'EUR', 'SAR', 'AED'];

export default function ParkinsonsPage({
  language,
  onChangeLanguage,
  preferences,
  onUpdatePreferences,
  capturedFile,
  previewUrl,
  onImageCaptured,
  onClearImage,
  onNavigate,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const recorderRef = useRef(null);
  const lastSpokenRef = useRef('');

  const [cameraActive, setCameraActive] = useState(false);
  const [voicePhase, setVoicePhase] = useState('idle'); // idle | listening | processing | responding
  const [recognizedCommand, setRecognizedCommand] = useState('');
  const [matchedIntent, setMatchedIntent] = useState('');
  const [manualCommand, setManualCommand] = useState('');
  const [voiceEngine, setVoiceEngine] = useState(
    isSpeechRecognitionSupported() ? 'auto' : 'gemini'
  );
  const [statusMessage, setStatusMessage] = useState(
    language === 'ur'
      ? 'پارکنسنز فرینڈلی موڈ تیار ہے۔ بڑے بٹن استعمال کریں یا آواز سے ہدایت دیں۔'
      : 'Parkinson’s-Friendly Accessibility Mode is ready. Use the large buttons or Start Listening.'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [resultData, setResultData] = useState(null);

  // Medicine & Currency dedicated touch inputs
  const [medicineQuery, setMedicineQuery] = useState('');
  const [currencyAmount, setCurrencyAmount] = useState('100');
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState('PKR');

  const speechAvailable = isSpeechRecognitionSupported() || isAudioRecordingSupported();

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const stopVoiceListeners = useCallback((cancelRecording = true) => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (recorderRef.current) {
      try {
        if (cancelRecording && recorderRef.current.cancel) {
          recorderRef.current.cancel();
        } else {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
      stopVoiceListeners();
    };
  }, [stopCameraStream, stopVoiceListeners]);

  const announce = useCallback(
    (text, langOverride = null) => {
      if (!text) return;
      lastSpokenRef.current = text;
      setVoicePhase('responding');
      onSpeak(text, () => setVoicePhase('idle'), langOverride);
    },
    [onSpeak]
  );

  const startCamera = async () => {
    setErrorMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Live camera is unavailable here. Use Upload Photo or Sample Photo below.';
      setErrorMessage(msg);
      return false;
    }
    stopCameraStream();
    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const msg =
        language === 'ur'
          ? 'کیمرہ شروع ہو گیا ہے۔ تصویر لینے کے لیے تصویر کھینچیں بٹن دبائیں۔'
          : 'Camera started. Press Capture Photo or select an analysis button.';
      setStatusMessage(msg);
      announce(msg);
      return true;
    } catch (err) {
      const msg =
        err?.name === 'NotReadableError'
          ? 'Webcam is currently in use by another tab or app. Close that tab/app or upload a photo.'
          : `Could not open camera (${err?.message || 'permission denied'}). Upload or load a sample photo instead.`;
      setErrorMessage(msg);
      announce(msg);
      return false;
    }
  };

  const capturePhoto = async () => {
    if (!cameraActive || !videoRef.current) return null;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return null;
    const file = new File([blob], `parkinsons-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const url = URL.createObjectURL(file);
    stopCameraStream();
    onImageCaptured(file, url, null);
    const msg = language === 'ur' ? 'تصویر محفوظ ہو گئی ہے۔' : 'Photo captured and ready.';
    setStatusMessage(msg);
    return file;
  };

  const getActiveImage = async () => {
    if (cameraActive) {
      const fresh = await capturePhoto();
      if (fresh) return fresh;
    }
    return capturedFile;
  };

  const runAction = async (label, fn, langOverride = null) => {
    setErrorMessage('');
    setVoicePhase('processing');
    setStatusMessage(
      (langOverride || language) === 'ur' ? `${label} پر کام جاری ہے...` : `Processing ${label}...`
    );
    try {
      const data = await fn();
      setResultData(data);
      const spoken = data?.spoken_text || data?.summary || data?.explanation || data?.answer || '';
      setStatusMessage(spoken || 'Done.');
      if (preferences.auto_speak && spoken) {
        announce(spoken, data?.language || langOverride);
      } else {
        setVoicePhase('idle');
      }
    } catch (err) {
      const msg = err?.message || 'Unable to complete action.';
      setErrorMessage(msg);
      setVoicePhase('idle');
      if (preferences.auto_speak) {
        announce(msg, langOverride);
      }
    }
  };

  const handleDescribe = async (langOverride = null) => {
    const activeLang = langOverride || language;
    const img = await getActiveImage();
    if (!img) {
      setErrorMessage('Please start camera and capture a photo, upload a photo, or load a sample first.');
      return;
    }
    runAction('Scene Description', () =>
      describeSurroundings({
        imageFile: img,
        language: activeLang,
        pakistaniContext: preferences.pakistani_context,
      }),
      activeLang
    );
  };

  const handleReadText = async (langOverride = null) => {
    const activeLang = langOverride || language;
    const img = await getActiveImage();
    if (!img) {
      setErrorMessage('Please capture, upload, or load a photo first to read text.');
      return;
    }
    runAction('Read Text', () =>
      readTextOCR({
        imageFile: img,
        language: activeLang,
        pakistaniContext: preferences.pakistani_context,
      }),
      activeLang
    );
  };

  const handleSafetyCheck = async (langOverride = null) => {
    const activeLang = langOverride || language;
    const img = await getActiveImage();
    if (!img) {
      setErrorMessage('Please capture, upload, or load a photo first to scan for hazards.');
      return;
    }
    runAction('Safety Check', () =>
      scanSafetyHazards({
        imageFile: img,
        language: activeLang,
        pakistaniContext: preferences.pakistani_context,
      }),
      activeLang
    );
  };

  const handleBanknoteCheck = async (langOverride = null) => {
    const activeLang = langOverride || language;
    const img = await getActiveImage();
    if (!img) {
      setErrorMessage('Please capture or load a banknote photo first.');
      return;
    }
    runAction('Banknote Recognition', () =>
      recognizeCurrency({ imageFile: img, language: activeLang }),
      activeLang
    );
  };

  const handleMedicineSubmit = async (customQuery = medicineQuery, langOverride = null) => {
    const activeLang = langOverride || language;
    const img = await getActiveImage();
    const q = (customQuery || '').trim();
    if (!img && !q) {
      setErrorMessage('Please enter a medicine name/question or capture a medicine packaging photo.');
      return;
    }
    runAction('Medicine Info', () =>
      analyzeMedicine({
        imageFile: img,
        query: q,
        language: activeLang,
        pakistaniContext: preferences.pakistani_context,
      }),
      activeLang
    );
  };

  const handleCurrencyConvert = async (customQuery = '', langOverride = null) => {
    const activeLang = langOverride || language;
    if (customQuery) {
      runAction('Currency Conversion', () =>
        convertCurrency({ query: customQuery, language: activeLang }),
        activeLang
      );
      return;
    }
    const amt = parseFloat(currencyAmount);
    if (!amt || amt <= 0) {
      setErrorMessage('Please enter an amount greater than 0.');
      return;
    }
    runAction('Currency Conversion', () =>
      convertCurrency({
        amount: amt,
        fromCurrency,
        toCurrency,
        language: activeLang,
      }),
      activeLang
    );
  };

  const handleVoiceTranscript = async (transcript) => {
    setRecognizedCommand(transcript);
    const parsed = parseVoiceCommand(transcript);
    setMatchedIntent(parsed.action);
    const activeLang = parsed.detectedLanguage || language;

    switch (parsed.action) {
      case 'stop_speaking':
        onStopSpeaking();
        setVoicePhase('idle');
        setStatusMessage(activeLang === 'ur' ? 'آواز روک دی گئی ہے۔' : 'Speech stopped.');
        return;
      case 'repeat':
        if (lastSpokenRef.current) {
          announce(lastSpokenRef.current, activeLang);
        } else {
          setStatusMessage('No previous instruction to repeat yet.');
        }
        return;
      case 'switch_urdu':
        onChangeLanguage('ur');
        setStatusMessage('زبان اردو میں تبدیل کر دی گئی ہے۔');
        announce('زبان اردو میں تبدیل کر دی گئی ہے۔', 'ur');
        return;
      case 'switch_english':
        onChangeLanguage('en');
        setStatusMessage('Language switched to English.');
        announce('Language switched to English.', 'en');
        return;
      case 'start_camera':
        await startCamera();
        return;
      case 'stop_camera':
        stopCameraStream();
        setStatusMessage('Camera stopped.');
        return;
      case 'capture':
        await capturePhoto();
        return;
      case 'describe_scene':
        await handleDescribe(activeLang);
        return;
      case 'read_text':
        await handleReadText(activeLang);
        return;
      case 'safety_scan':
        await handleSafetyCheck(activeLang);
        return;
      case 'check_currency':
        await handleBanknoteCheck(activeLang);
        return;
      case 'convert_currency':
        await handleCurrencyConvert(transcript, activeLang);
        return;
      case 'medicine_info':
        await handleMedicineSubmit(transcript, activeLang);
        return;
      case 'identify_colors': {
        const img = await getActiveImage();
        if (!img) {
          setErrorMessage('Please capture or load a photo first.');
          return;
        }
        await runAction('Color Helper', () =>
          identifyColors({ imageFile: img, language: activeLang, pakistaniContext: preferences.pakistani_context }),
          activeLang
        );
        return;
      }
      case 'navigate':
        if (parsed.target) onNavigate(parsed.target);
        return;
      default: {
        const img = await getActiveImage();
        await runAction('Voice Question', () =>
          askVoiceAssistant({
            question: transcript,
            imageFile: img,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          }),
          activeLang
        );
      }
    }
  };

  const startGeminiMic = async () => {
    setErrorMessage('');
    const handle = await startGeminiAudioRecorder({
      onStarted: () => setVoicePhase('listening'),
      onAudioReady: async (audioBlob) => {
        recorderRef.current = null;
        setVoicePhase('processing');
        try {
          const res = await transcribeVoiceAudio({ audioBlob, language });
          if (!res.transcript) {
            setVoicePhase('idle');
            setErrorMessage('No clear speech detected. Please try speaking again or use the large touch buttons.');
            return;
          }
          await handleVoiceTranscript(res.transcript);
        } catch (err) {
          setVoicePhase('idle');
          setErrorMessage(err?.message || 'Could not transcribe audio.');
        }
      },
      onError: (msg) => {
        recorderRef.current = null;
        setVoicePhase('idle');
        setErrorMessage(msg);
      },
    });
    recorderRef.current = handle;
  };

  const handleStartListening = () => {
    setErrorMessage('');
    onStopSpeaking();
    stopVoiceListeners();

    if (voiceEngine === 'gemini' || !isSpeechRecognitionSupported()) {
      startGeminiMic();
      return;
    }

    setVoicePhase('listening');
    setStatusMessage(
      language === 'ur' ? 'سن رہا ہوں... اب بولیں' : 'Listening now... Please speak your command.'
    );
    recognitionRef.current = startSpeechRecognition({
      language,
      onResult: (transcript) => {
        recognitionRef.current = null;
        handleVoiceTranscript(transcript);
      },
      onError: (msg, code) => {
        recognitionRef.current = null;
        if (code === 'network' && isAudioRecordingSupported()) {
          setVoiceEngine('gemini');
          startGeminiMic();
          return;
        }
        setVoicePhase('idle');
        setErrorMessage(msg);
      },
      onEnd: () => {
        recognitionRef.current = null;
        setVoicePhase((prev) => (prev === 'listening' ? 'idle' : prev));
      },
    });
  };

  const handleStopListening = () => {
    stopVoiceListeners();
    onStopSpeaking();
    setVoicePhase('idle');
    setStatusMessage(language === 'ur' ? 'سننا بند کر دیا گیا ہے۔' : 'Stopped listening.');
  };

  const speechSpeedOptions = [
    { label: language === 'ur' ? 'آہستہ (0.75x)' : 'Slower (0.75x)', rate: 0.75 },
    { label: language === 'ur' ? 'عام رفتار (1.0x)' : 'Normal (1.0x)', rate: 1.0 },
    { label: language === 'ur' ? 'تیز (1.25x)' : 'Faster (1.25x)', rate: 1.25 },
  ];

  return (
    <div className="parkinsons-mode space-y-8 pb-16">
      {/* Header + Accessibility Notice */}
      <section className="surface-card rounded-3xl border-2 border-brand-400/40 bg-navy-900 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-500/20 px-4 py-1.5 text-sm font-bold text-brand-300">
              <Accessibility className="h-5 w-5" aria-hidden="true" />
              <span>PARKINSON’S-FRIENDLY ACCESSIBILITY MODE</span>
            </div>
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">
              {language === 'ur'
                ? 'آسان موٹر و وائس کنٹرول ڈیش بورڈ'
                : 'Large-Target Motor & Voice Dashboard'}
            </h1>
            <p className="muted-text max-w-3xl text-lg text-slate-200">
              {language === 'ur'
                ? 'بڑے اور کھلے بٹن، کم حرکت والا ڈیزائن، واضح متن اور مکمل آواز کنٹرول۔'
                : 'Designed with extra-large spaced buttons, reduced motion, high visibility, and single-tap voice or touch controls.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onChangeLanguage(language === 'en' ? 'ur' : 'en')}
              className="flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 border-white/25 bg-navy-950 px-5 py-3 text-base font-bold text-white"
            >
              <Languages className="h-5 w-5 text-brand-400" aria-hidden="true" />
              <span>{language === 'en' ? 'Switch to اردو (Urdu)' : 'Switch to English'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({ ...preferences, high_contrast: !preferences.high_contrast })
              }
              aria-pressed={preferences.high_contrast}
              className="flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 border-yellow-400/50 bg-navy-950 px-5 py-3 text-base font-bold text-yellow-200"
            >
              <Contrast className="h-5 w-5" aria-hidden="true" />
              <span>High Contrast: {preferences.high_contrast ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({ ...preferences, large_text: !preferences.large_text })
              }
              aria-pressed={preferences.large_text}
              className="flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 border-brand-400/50 bg-navy-950 px-5 py-3 text-base font-bold text-brand-200"
            >
              <Type className="h-5 w-5" aria-hidden="true" />
              <span>Large Text: {preferences.large_text ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-950/40 p-4 text-sm text-amber-100">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
          <p>
            <strong>Accessibility Feature Notice:</strong> This mode provides large-target UI and speech adjustments for easier usability. It is <strong>not</strong> a medical diagnostic tool and does not detect or assess Parkinson’s disease or tremor severity.
          </p>
        </div>
      </section>

      {/* Voice Control & Speech Speed Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-label="Parkinson's Voice Control"
          className="surface-card space-y-5 rounded-3xl border-2 border-white/15 bg-navy-900 p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-extrabold text-white">
              {language === 'ur' ? 'وائس کنٹرول' : 'Voice Control'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setVoiceEngine((prev) => (prev === 'gemini' ? 'auto' : 'gemini'))
                }
                className="min-h-[44px] rounded-xl border border-white/20 bg-navy-950 px-3.5 py-2 text-xs font-bold text-slate-200"
              >
                Mic: {voiceEngine === 'gemini' ? 'Gemini Audio' : 'Browser + Fallback'}
              </button>
              <span className="rounded-xl bg-navy-950 px-4 py-2 text-sm font-bold uppercase tracking-wider text-brand-300">
                Status: {voicePhase}
              </span>
            </div>
          </div>

          {/* 3 Extra-Large Well-Spaced Voice Buttons */}
          <div className="grid gap-5 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleStartListening}
              disabled={!speechAvailable || voicePhase === 'listening' || voicePhase === 'processing'}
              className="primary-btn flex min-h-[82px] items-center justify-center gap-3 rounded-2xl bg-brand-600 px-5 py-4 text-lg font-extrabold text-white disabled:opacity-50"
            >
              <Mic className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>{language === 'ur' ? 'سننا شروع کریں' : 'Start Listening'}</span>
            </button>

            <button
              type="button"
              onClick={handleStopListening}
              className="flex min-h-[82px] items-center justify-center gap-3 rounded-2xl border-2 border-red-400 bg-red-900/70 px-5 py-4 text-lg font-extrabold text-white"
            >
              <MicOff className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>{language === 'ur' ? 'سننا بند کریں' : 'Stop Listening'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                lastSpokenRef.current
                  ? announce(lastSpokenRef.current)
                  : announce(statusMessage)
              }
              className="flex min-h-[82px] items-center justify-center gap-3 rounded-2xl border-2 border-white/25 bg-navy-800 px-5 py-4 text-lg font-extrabold text-white"
            >
              <RotateCw className="h-7 w-7 shrink-0 text-brand-300" aria-hidden="true" />
              <span>{language === 'ur' ? 'آخری ہدایت دہرائیں' : 'Repeat Last Instruction'}</span>
            </button>
          </div>

          {/* Recognized Command + Live Output */}
          <div className="space-y-3 rounded-2xl border border-white/15 bg-navy-950 p-5">
            {recognizedCommand && (
              <div className="rounded-xl border border-brand-400/30 bg-brand-950/40 px-4 py-3 text-base">
                <span className="font-bold text-brand-300">Recognized Command: </span>
                <span className="font-semibold text-white">&ldquo;{recognizedCommand}&rdquo;</span>
                {matchedIntent && (
                  <span className="ml-2 text-xs uppercase text-slate-400">({matchedIntent})</span>
                )}
              </div>
            )}

            <p
              dir={language === 'ur' ? 'rtl' : 'ltr'}
              className="text-xl font-semibold leading-relaxed text-white"
            >
              {statusMessage}
            </p>

            {errorMessage && (
              <p role="alert" className="rounded-xl bg-red-950/70 p-3 text-base font-semibold text-red-200">
                {errorMessage}
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualCommand.trim()) return;
              const cmd = manualCommand;
              setManualCommand('');
              handleVoiceTranscript(cmd);
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={manualCommand}
              onChange={(e) => setManualCommand(e.target.value)}
              placeholder={
                language === 'ur'
                  ? 'یا کمانڈ یہاں لکھیں (مثلاً: ماحول بتائیں / Panadol kis liye hai)...'
                  : 'Or type a command in English, Urdu, or Roman Urdu (e.g., "Mahol batao")...'
              }
              aria-label="Type a voice command"
              className="min-h-[60px] flex-1 rounded-2xl border-2 border-white/20 bg-navy-950 px-4 py-3 text-lg text-white placeholder-slate-400"
            />
            <button
              type="submit"
              disabled={!manualCommand.trim() || voicePhase === 'processing'}
              className="primary-btn flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 py-3 text-lg font-extrabold text-white disabled:opacity-50"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
              <span>{language === 'ur' ? 'چلائیں' : 'Run'}</span>
            </button>
          </form>
        </section>

        {/* Speech Speed & Language Settings */}
        <section
          aria-label="Speech Settings"
          className="surface-card space-y-5 rounded-3xl border-2 border-white/15 bg-navy-900 p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl font-extrabold text-white">
              {language === 'ur' ? 'آواز اور رفتار کی ترتیبات' : 'Speech Settings'}
            </h2>
            <button
              type="button"
              onClick={onStopSpeaking}
              className="flex min-h-[52px] items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-base font-bold text-white"
            >
              <Square className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>{language === 'ur' ? 'آواز روکیں' : 'Stop Speech'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <p className="text-base font-bold text-slate-200">
              {language === 'ur' ? 'بولنے کی رفتار منتخب کریں:' : 'Select Speech Speed:'}
            </p>
            <div className="grid gap-4">
              {speechSpeedOptions.map((opt) => {
                const selected = Math.abs(preferences.speech_rate - opt.rate) < 0.08;
                return (
                  <button
                    key={opt.rate}
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({ ...preferences, speech_rate: opt.rate })
                    }
                    className={`flex min-h-[64px] items-center justify-between rounded-2xl border-2 px-5 py-3 text-lg font-bold ${
                      selected
                        ? 'border-brand-400 bg-brand-600 text-white'
                        : 'border-white/20 bg-navy-950 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Volume2 className="h-6 w-6" aria-hidden="true" />
                      <span>{opt.label}</span>
                    </span>
                    {selected && <span className="text-sm uppercase">Active</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Camera + Extra-Large Touch Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface-card space-y-5 rounded-3xl border-2 border-white/15 bg-navy-900 p-6 lg:col-span-5">
          <h2 className="text-2xl font-extrabold text-white">
            {language === 'ur' ? 'کیمرہ اور تصویر' : 'Camera & Image'}
          </h2>

          <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl border-2 border-white/15 bg-navy-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && previewUrl && (
              <img
                src={previewUrl}
                alt="Preview for Parkinson's mode"
                className="h-full w-full object-contain"
              />
            )}
            {!cameraActive && !previewUrl && (
              <p className="px-4 text-center text-base text-slate-300">
                Press Start Camera, Upload Photo, or load a Sample Image below.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="primary-btn flex min-h-[70px] items-center justify-center gap-3 rounded-2xl bg-brand-600 px-5 py-3 text-lg font-bold text-white"
              >
                <Camera className="h-6 w-6" aria-hidden="true" />
                <span>{language === 'ur' ? 'کیمرہ شروع کریں' : 'Start Camera'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="flex min-h-[70px] items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-5 py-3 text-lg font-bold text-white"
                >
                  <Camera className="h-6 w-6" aria-hidden="true" />
                  <span>{language === 'ur' ? 'تصویر کھینچیں' : 'Capture Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="flex min-h-[70px] items-center justify-center gap-3 rounded-2xl border-2 border-red-400 bg-red-950 px-5 py-3 text-lg font-bold text-red-100"
                >
                  <VideoOff className="h-6 w-6" aria-hidden="true" />
                  <span>{language === 'ur' ? 'کیمرہ بند' : 'Stop Camera'}</span>
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                stopCameraStream();
                onImageCaptured(file, URL.createObjectURL(file), null);
                setStatusMessage('Photo uploaded and ready.');
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[70px] items-center justify-center gap-3 rounded-2xl border-2 border-white/25 bg-navy-800 px-5 py-3 text-lg font-bold text-white"
            >
              <Upload className="h-6 w-6 text-brand-300" aria-hidden="true" />
              <span>{language === 'ur' ? 'تصویر اپ لوڈ' : 'Upload Photo'}</span>
            </button>
          </div>

          <div className="grid gap-3">
            {SAMPLE_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={async () => {
                  const file = await createSampleImageFile(s.id);
                  onImageCaptured(file, URL.createObjectURL(file), s);
                  setStatusMessage(`Sample loaded: ${s.title}`);
                }}
                className="flex min-h-[58px] items-center justify-between rounded-2xl border border-white/20 bg-navy-950 px-4 py-3 text-left text-base font-bold text-white"
              >
                <span>Load Sample: {language === 'ur' ? s.titleUr : s.title}</span>
              </button>
            ))}
            {previewUrl && (
              <button
                type="button"
                onClick={onClearImage}
                className="min-h-[56px] rounded-2xl border border-red-400/40 bg-red-950/40 px-4 py-2 text-base font-bold text-red-200"
              >
                Clear Image
              </button>
            )}
          </div>
        </section>

        {/* Right: Large Touch Controls for Vision, Medicine & Currency */}
        <section className="surface-card space-y-6 rounded-3xl border-2 border-white/15 bg-navy-900 p-6 lg:col-span-7">
          <h2 className="text-2xl font-extrabold text-white">
            {language === 'ur' ? 'بڑے ٹچ کنٹرولز' : 'Large Touch Controls'}
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDescribe}
              className="primary-btn flex min-h-[76px] items-center justify-center gap-3 rounded-2xl bg-brand-600 px-5 py-4 text-lg font-extrabold text-white"
            >
              <Eye className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>{language === 'ur' ? 'ماحول بتائیں' : 'Describe Surroundings'}</span>
            </button>

            <button
              type="button"
              onClick={handleReadText}
              className="flex min-h-[76px] items-center justify-center gap-3 rounded-2xl border-2 border-brand-400/50 bg-navy-800 px-5 py-4 text-lg font-extrabold text-white"
            >
              <BookOpen className="h-7 w-7 shrink-0 text-brand-300" aria-hidden="true" />
              <span>{language === 'ur' ? 'تحریر پڑھیں' : 'Read Text (OCR)'}</span>
            </button>

            <button
              type="button"
              onClick={handleSafetyCheck}
              className="flex min-h-[76px] items-center justify-center gap-3 rounded-2xl border-2 border-amber-400/50 bg-amber-950/50 px-5 py-4 text-lg font-extrabold text-amber-100"
            >
              <ShieldAlert className="h-7 w-7 shrink-0 text-amber-300" aria-hidden="true" />
              <span>{language === 'ur' ? 'خطرہ چیک کریں' : 'Safety & Hazard Check'}</span>
            </button>

            <button
              type="button"
              onClick={handleBanknoteCheck}
              className="flex min-h-[76px] items-center justify-center gap-3 rounded-2xl border-2 border-emerald-400/50 bg-emerald-950/40 px-5 py-4 text-lg font-extrabold text-emerald-100"
            >
              <Banknote className="h-7 w-7 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>{language === 'ur' ? 'پاکستانی نوٹ پہچانیں' : 'Check PKR Banknote'}</span>
            </button>
          </div>

          {/* Medicine Assistant Card */}
          <div className="space-y-4 rounded-2xl border-2 border-cyan-400/30 bg-navy-950 p-5">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-cyan-200">
              <Pill className="h-6 w-6" aria-hidden="true" />
              <span>{language === 'ur' ? 'دوائی کی معلومات' : 'Medicine Assistant'}</span>
            </h3>
            <div className="flex flex-col gap-4 sm:flex-row">
              <input
                type="text"
                value={medicineQuery}
                onChange={(e) => setMedicineQuery(e.target.value)}
                placeholder="Ask medicine name or read attached packaging photo..."
                className="min-h-[62px] flex-1 rounded-2xl border-2 border-white/20 bg-navy-900 px-4 py-3 text-lg text-white"
              />
              <button
                type="button"
                onClick={() => handleMedicineSubmit()}
                className="flex min-h-[62px] items-center justify-center gap-2 rounded-2xl bg-cyan-600 px-6 py-3 text-lg font-extrabold text-white"
              >
                <Send className="h-5 w-5" aria-hidden="true" />
                <span>{language === 'ur' ? 'دوائی چیک کریں' : 'Check Medicine'}</span>
              </button>
            </div>
          </div>

          {/* Live Currency Converter Card */}
          <div className="space-y-4 rounded-2xl border-2 border-emerald-400/30 bg-navy-950 p-5">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-emerald-200">
              <ArrowLeftRight className="h-6 w-6" aria-hidden="true" />
              <span>{language === 'ur' ? 'لائیو کرنسی کنورٹر' : 'Live Currency Converter'}</span>
            </h3>
            <div className="grid gap-4 sm:grid-cols-4">
              <input
                type="number"
                min="0.01"
                step="any"
                value={currencyAmount}
                onChange={(e) => setCurrencyAmount(e.target.value)}
                aria-label="Amount to convert"
                className="min-h-[62px] rounded-2xl border-2 border-white/20 bg-navy-900 px-4 py-3 text-lg font-bold text-white"
              />
              <select
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value)}
                aria-label="Source currency"
                className="min-h-[62px] rounded-2xl border-2 border-white/20 bg-navy-900 px-4 py-3 text-lg font-bold text-white"
              >
                {MAJOR_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value)}
                aria-label="Target currency"
                className="min-h-[62px] rounded-2xl border-2 border-white/20 bg-navy-900 px-4 py-3 text-lg font-bold text-white"
              >
                {MAJOR_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleCurrencyConvert()}
                className="flex min-h-[62px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-lg font-extrabold text-white"
              >
                <span>{language === 'ur' ? 'تبدیل کریں' : 'Convert'}</span>
              </button>
            </div>
          </div>

          {/* Structured Result Details */}
          {resultData && (
            <div className="space-y-3 rounded-2xl border-2 border-white/15 bg-navy-950 p-5">
              {resultData.mode === 'medicine' && (
                <>
                  <p className="text-xl font-extrabold text-cyan-200">{resultData.medicine_name}</p>
                  <p className="text-base text-slate-200">
                    <strong>Packaging Text:</strong> {resultData.package_text_read}
                  </p>
                  <p className="text-base text-white">
                    <strong>General Purpose:</strong> {resultData.general_purpose}
                  </p>
                  <p className="text-sm text-amber-200">{resultData.medical_disclaimer}</p>
                </>
              )}
              {resultData.mode === 'currency_convert' && (
                <>
                  <p className="text-2xl font-extrabold text-emerald-300">
                    {resultData.amount} {resultData.from_currency} = {Number(resultData.converted_amount).toLocaleString()} {resultData.to_currency}
                  </p>
                  <p className="text-sm text-slate-300">
                    Rate: 1 {resultData.from_currency} = {resultData.exchange_rate} {resultData.to_currency} · Updated: {resultData.last_updated}
                  </p>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
