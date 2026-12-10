import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Banknote,
  BookOpen,
  Camera,
  Eye,
  HelpCircle,
  Mic,
  MicOff,
  Palette,
  RotateCw,
  Send,
  ShieldAlert,
  Square,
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
import {
  playErrorCue,
  playListeningCue,
  playShutterCue,
  playSuccessCue,
  playThinkingCue,
} from '../utils/audioCues';
import { createSampleImageFile, SAMPLE_SCENARIOS } from '../utils/sampleScenarios';
import { parseVoiceCommand, VOICE_COMMANDS_HELP } from '../utils/voiceCommands';

export default function HandsFreePage({
  language,
  onChangeLanguage,
  preferences,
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
  const audioRecorderRef = useRef(null);
  const continuousRef = useRef(false);
  const lastSpokenRef = useRef('');

  const [continuousLoop, setContinuousLoop] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState(
    isSpeechRecognitionSupported() ? 'auto' : 'gemini'
  );
  const [manualCommand, setManualCommand] = useState('');
  const [recognizedText, setRecognizedText] = useState('');
  const [recognizedIntent, setRecognizedIntent] = useState('');
  const [statusBanner, setStatusBanner] = useState(
    language === 'ur'
      ? 'ہینڈز فری وائس موڈ تیار ہے۔ بولنے کے لیے بڑا مائیک بٹن یا Spacebar دبائیں۔'
      : 'Hands-Free Blind Voice Mode ready. Press the large Mic button or Spacebar to speak a command.'
  );
  const [commandHistory, setCommandHistory] = useState([]);

  const speechSupported = isSpeechRecognitionSupported() || isAudioRecordingSupported();

  useEffect(() => {
    continuousRef.current = continuousLoop;
  }, [continuousLoop]);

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

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [stopCameraStream]);

  const speakAndThen = useCallback(
    (text, { allowAutoListen = true, langOverride = null } = {}) => {
      if (!text) return;
      lastSpokenRef.current = text;
      onSpeak(
        text,
        () => {
          if (allowAutoListen && continuousRef.current) {
            setTimeout(() => {
              if (continuousRef.current) {
                triggerListenRef.current?.();
              }
            }, 450);
          }
        },
        langOverride
      );
    },
    [onSpeak]
  );

  const startCameraStream = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg =
        language === 'ur'
          ? 'اس براؤزر میں لائیو کیمرہ دستیاب نہیں، آپ نمونہ تصویر استعمال کر سکتے ہیں۔'
          : 'Live camera is unavailable here. You can load a sample photo or upload an image.';
      setStatusBanner(msg);
      playErrorCue();
      speakAndThen(msg);
      return false;
    }

    stopCameraStream();
    try {
      let stream = null;
      let lastErr = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (err1) {
        lastErr = err1;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } catch (err2) {
          lastErr = err2;
          // Try each available videoinput device in case default camera is busy/virtual
          const devices = (await navigator.mediaDevices.enumerateDevices?.()) || [];
          const cams = devices.filter((d) => d.kind === 'videoinput');
          for (const cam of cams) {
            try {
              stream = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: cam.deviceId } },
                audio: false,
              });
              if (stream) break;
            } catch (errCam) {
              lastErr = errCam;
            }
          }
        }
      }

      if (!stream) {
        throw lastErr || new Error('Could not open any camera device.');
      }

      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const msg =
        language === 'ur'
          ? 'کیمرہ شروع ہو گیا ہے۔ اب کہیں: ماحول بتائیں، تحریر پڑھیں، یا خطرہ چیک کریں۔'
          : 'Camera is now active. Say Describe surroundings, Read text, Check currency, or Safety check.';
      setStatusBanner(msg);
      playSuccessCue();
      speakAndThen(msg);
      return true;
    } catch (err) {
      const errText = (err?.message || '').toLowerCase();
      const isBusy = err?.name === 'NotReadableError' || errText.includes('in use');
      const msg = isBusy
        ? language === 'ur'
          ? 'کیمرہ اس وقت کسی دوسری ٹیب یا ایپ (مثلاً Teams یا دوسری RaahAI ٹیب) میں استعمال ہو رہا ہے۔ اسے بند کر کے دوبارہ کوشش کریں یا نیچے سے تصویر اپ لوڈ کریں۔'
          : 'Your webcam is currently in use by another browser tab or Windows app (such as another RaahAI tab, Teams, Zoom, or Camera). Close that tab/app and try again, or upload/load a sample photo below.'
        : language === 'ur'
          ? 'کیمرے کی اجازت نہیں ملی۔ براہ کرم کیمرے کی اجازت دیں یا نیچے سے تصویر اپ لوڈ کریں۔'
          : `Camera access blocked (${err?.message || 'permission denied'}). Upload a photo or load a sample photo below to test.`;
      setStatusBanner(msg);
      playErrorCue();
      speakAndThen(msg);
      return false;
    }
  }, [language, speakAndThen, stopCameraStream]);

  const snapFromLiveCamera = useCallback(async () => {
    if (!cameraActive || !videoRef.current) return null;
    const video = videoRef.current;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(video, 0, 0, w, h);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return null;

    const file = new File([blob], `voice-snap-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const url = URL.createObjectURL(file);
    playShutterCue();
    onImageCaptured(file, url, null);
    return file;
  }, [cameraActive, onImageCaptured]);

  const getActiveOrSnappedImage = useCallback(async () => {
    if (cameraActive) {
      const fresh = await snapFromLiveCamera();
      if (fresh) return fresh;
    }
    return capturedFile;
  }, [cameraActive, capturedFile, snapFromLiveCamera]);

  const logEntry = (spoken, intent, reply) => {
    setCommandHistory((prev) => [
      { id: `${Date.now()}-${Math.random()}`, spoken, intent, reply },
      ...prev.slice(0, 9),
    ]);
  };

  const executeVoiceCommand = useCallback(
    async (rawText) => {
      const parsed = parseVoiceCommand(rawText);
      const { action, transcript } = parsed;
      setRecognizedText(transcript);
      setRecognizedIntent(action);

      if (action === 'stop_speaking') {
        setContinuousLoop(false);
        continuousRef.current = false;
        onStopSpeaking();
        setStatusBanner(language === 'ur' ? 'آواز روک دی گئی ہے۔' : 'Speech stopped.');
        logEntry(transcript, 'Stop Speaking', 'Silenced output.');
        return;
      }

      if (action === 'repeat') {
        const msg =
          lastSpokenRef.current ||
          (language === 'ur' ? 'دہرانے کے لیے ابھی کوئی پیغام نہیں ہے۔' : 'Nothing to repeat yet.');
        setStatusBanner(msg);
        speakAndThen(msg);
        logEntry(transcript, 'Repeat', msg);
        return;
      }

      if (action === 'help') {
        const helpSpeech =
          language === 'ur'
            ? 'آپ یہ کمانڈز بول سکتے ہیں: کیمرہ شروع کریں، تصویر کھینچیں، ماحول بتائیں، تحریر پڑھیں، کرنسی چیک کریں، خطرہ چیک کریں، رنگ بتائیں، دہرائیں، یا رک جائیں۔'
            : 'You can say: Start camera, Take photo, Describe surroundings, Read text, Check currency, Safety check, What color is this, Repeat, Stop speaking, Switch to Urdu, or ask any question.';
        setStatusBanner(helpSpeech);
        speakAndThen(helpSpeech);
        logEntry(transcript, 'Help', helpSpeech);
        return;
      }

      if (action === 'switch_urdu') {
        onChangeLanguage('ur');
        const msg = 'زبان اردو میں تبدیل کر دی گئی ہے۔ اب آپ اردو میں بات کر سکتے ہیں۔';
        setStatusBanner(msg);
        speakAndThen(msg, { allowAutoListen: true, langOverride: 'ur' });
        logEntry(transcript, 'Language -> Urdu', msg);
        return;
      }

      if (action === 'switch_english') {
        onChangeLanguage('en');
        const msg = 'Switched language to English.';
        setStatusBanner(msg);
        speakAndThen(msg, { allowAutoListen: true, langOverride: 'en' });
        logEntry(transcript, 'Language -> English', msg);
        return;
      }

      if (action === 'start_camera') {
        await startCameraStream();
        logEntry(transcript, 'Start Camera', 'Camera activation requested.');
        return;
      }

      if (action === 'stop_camera') {
        stopCameraStream();
        const msg = language === 'ur' ? 'کیمرہ بند کر دیا گیا ہے۔' : 'Camera turned off.';
        setStatusBanner(msg);
        speakAndThen(msg);
        logEntry(transcript, 'Stop Camera', msg);
        return;
      }

      if (action === 'capture') {
        if (!cameraActive) {
          const msg =
            language === 'ur'
              ? 'کیمرہ ابھی بند ہے۔ پہلے "کیمرہ شروع کریں" کہیں۔'
              : 'Camera is off. Say Start camera first, or load a sample photo below.';
          setStatusBanner(msg);
          playErrorCue();
          speakAndThen(msg);
          logEntry(transcript, 'Capture (Camera Off)', msg);
          return;
        }
        await snapFromLiveCamera();
        const msg =
          language === 'ur'
            ? 'تصویر لے لی گئی ہے۔ اب کہیں ماحول بتائیں یا تحریر پڑھیں۔'
            : 'Photo captured. Say Describe surroundings, Read text, or ask a question.';
        setStatusBanner(msg);
        speakAndThen(msg);
        logEntry(transcript, 'Capture Photo', msg);
        return;
      }

      if (action === 'clear_image') {
        onClearImage();
        const msg = language === 'ur' ? 'تصویر صاف کر دی گئی ہے۔' : 'Image cleared.';
        setStatusBanner(msg);
        speakAndThen(msg);
        logEntry(transcript, 'Clear Photo', msg);
        return;
      }

      if (action === 'navigate' && parsed.target) {
        onStopSpeaking();
        onNavigate(parsed.target);
        return;
      }

      // AI-powered actions
      setProcessing(true);
      playThinkingCue();
      setStatusBanner(
        language === 'ur'
          ? `عمل جاری ہے (${transcript})...`
          : `Processing "${transcript}" with Gemini...`
      );

      try {
        let imageToUse = await getActiveOrSnappedImage();

        if (
          !imageToUse &&
          action !== 'ask_question' &&
          action !== 'medicine_info' &&
          action !== 'convert_currency'
        ) {
          const needPhotoMsg =
            language === 'ur'
              ? 'ابھی کوئی تصویر موجود نہیں۔ پہلے "کیمرہ شروع کریں" کہیں یا نیچے سے نمونہ تصویر منتخب کریں۔'
              : 'No image is available yet. Say Start camera or load a sample photo below first.';
          setStatusBanner(needPhotoMsg);
          playErrorCue();
          speakAndThen(needPhotoMsg);
          logEntry(transcript, action, needPhotoMsg);
          return;
        }

        let responseText = '';
        const activeLang = parsed.detectedLanguage || language;
        if (action === 'describe_scene') {
          const data = await describeSurroundings({
            imageFile: imageToUse,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || data.summary;
        } else if (action === 'read_text') {
          const data = await readTextOCR({
            imageFile: imageToUse,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || data.explanation;
        } else if (action === 'medicine_info') {
          const data = await analyzeMedicine({
            imageFile: imageToUse,
            query: transcript,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || `${data.medicine_name}. ${data.general_purpose}`;
        } else if (action === 'convert_currency') {
          const data = await convertCurrency({
            query: transcript,
            language: activeLang,
          });
          responseText = data.spoken_text || data.summary;
        } else if (action === 'check_currency') {
          const data = await recognizeCurrency({
            imageFile: imageToUse,
            language: activeLang,
          });
          responseText = data.spoken_text || `${data.currency_name}. ${data.description}`;
        } else if (action === 'safety_scan') {
          const data = await scanSafetyHazards({
            imageFile: imageToUse,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || data.summary;
        } else if (action === 'identify_colors') {
          const data = await identifyColors({
            imageFile: imageToUse,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || data.summary;
        } else {
          // Conversational Gemini Voice Q&A fallback
          const data = await askVoiceAssistant({
            question: transcript,
            imageFile: imageToUse,
            language: activeLang,
            pakistaniContext: preferences.pakistani_context,
          });
          responseText = data.spoken_text || data.answer;
        }

        playSuccessCue();
        setStatusBanner(responseText);
        speakAndThen(responseText, { langOverride: activeLang });
        logEntry(transcript, action, responseText);
      } catch (err) {
        const errMsg = err?.message || 'Gemini request failed.';
        playErrorCue();
        setStatusBanner(errMsg);
        speakAndThen(errMsg, { allowAutoListen: false });
        logEntry(transcript, `${action} (Error)`, errMsg);
      } finally {
        setProcessing(false);
      }
    },
    [
      cameraActive,
      getActiveOrSnappedImage,
      language,
      onChangeLanguage,
      onClearImage,
      onNavigate,
      onSpeak,
      onStopSpeaking,
      preferences.pakistani_context,
      snapFromLiveCamera,
      speakAndThen,
      startCameraStream,
      stopCameraStream,
    ]
  );

  const startGeminiMicRecording = useCallback(async () => {
    setStatusBanner(
      language === 'ur'
        ? 'جیمینی مائیک ریکارڈنگ شروع ہو رہی ہے... بولیں (یا روکنے کے لیے دوبارہ دبائیں)۔'
        : 'Recording via Gemini Mic... Speak now (auto-stops on pause, or tap Mic to send).'
    );
    const handle = await startGeminiAudioRecorder({
      onStarted: () => {
        setListening(true);
      },
      onAudioReady: async (audioBlob) => {
        audioRecorderRef.current = null;
        setListening(false);
        setProcessing(true);
        playThinkingCue();
        setStatusBanner(
          language === 'ur'
            ? 'آواز جیمینی کو بھیجی جا رہی ہے...'
            : 'Transcribing your voice with Gemini...'
        );
        try {
          const res = await transcribeVoiceAudio({ audioBlob, language });
          setProcessing(false);
          if (!res.transcript) {
            const emptyMsg =
              language === 'ur'
                ? 'کوئی آواز سنائی نہیں دی۔ دوبارہ بولیں یا نیچے لکھیں۔'
                : 'No clear speech heard. Please try again or type below.';
            playErrorCue();
            setStatusBanner(emptyMsg);
            return;
          }
          executeVoiceCommand(res.transcript);
        } catch (err) {
          setProcessing(false);
          const msg = err?.message || 'Gemini voice transcription failed.';
          playErrorCue();
          setStatusBanner(msg);
        }
      },
      onError: (errMsg) => {
        audioRecorderRef.current = null;
        setListening(false);
        playErrorCue();
        setStatusBanner(errMsg);
      },
    });
    audioRecorderRef.current = handle;
  }, [executeVoiceCommand, language]);

  const triggerListen = useCallback(() => {
    if (!speechSupported || processing) return;
    if (listening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (audioRecorderRef.current) {
        audioRecorderRef.current.stop();
        audioRecorderRef.current = null;
      }
      setListening(false);
      return;
    }

    onStopSpeaking();
    playListeningCue();

    if (voiceEngine === 'gemini' || !isSpeechRecognitionSupported()) {
      startGeminiMicRecording();
      return;
    }

    setListening(true);
    setStatusBanner(
      language === 'ur' ? 'سن رہا ہوں... اب کمانڈ بولیں۔' : 'Listening... Speak your command now.'
    );

    recognitionRef.current = startSpeechRecognition({
      language,
      onResult: (transcript) => {
        recognitionRef.current = null;
        setListening(false);
        executeVoiceCommand(transcript);
      },
      onError: (errMsg, code) => {
        recognitionRef.current = null;
        setListening(false);
        // Automatically switch to Gemini MediaRecorder when browser SpeechRecognition hits 'network'
        if (code === 'network' && isAudioRecordingSupported()) {
          setVoiceEngine('gemini');
          startGeminiMicRecording();
          return;
        }
        playErrorCue();
        setStatusBanner(errMsg);
      },
      onEnd: () => {
        recognitionRef.current = null;
        setListening(false);
      },
    });
  }, [
    executeVoiceCommand,
    language,
    listening,
    onStopSpeaking,
    processing,
    speechSupported,
    startGeminiMicRecording,
    voiceEngine,
  ]);

  const triggerListenRef = useRef(triggerListen);
  useEffect(() => {
    triggerListenRef.current = triggerListen;
  }, [triggerListen]);

  // Spacebar push-to-talk when on Blind Voice Mode (outside text inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.code === 'Space') {
        e.preventDefault();
        triggerListenRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleContinuous = () => {
    const next = !continuousLoop;
    setContinuousLoop(next);
    continuousRef.current = next;
    if (next) {
      const msg =
        language === 'ur'
          ? 'مسلسل وائس کنٹرول موڈ فعال ہو گیا ہے۔'
          : 'Continuous hands-free voice loop enabled. Speak a command after each beep.';
      setStatusBanner(msg);
      speakAndThen(msg, { allowAutoListen: true });
    } else {
      onStopSpeaking();
      setStatusBanner('Continuous voice loop paused.');
    }
  };

  const handleLoadSample = async (scenario) => {
    stopCameraStream();
    const file = await createSampleImageFile(scenario.id);
    const url = URL.createObjectURL(file);
    playShutterCue();
    onImageCaptured(file, url, scenario);
    const msg =
      language === 'ur'
        ? `نمونہ تصویر لوڈ ہو گئی ہے: ${scenario.titleUr}`
        : `Sample image loaded: ${scenario.title}. Say Describe surroundings or tap a command.`;
    setStatusBanner(msg);
    speakAndThen(msg, { allowAutoListen: false });
  };

  const helpItems = VOICE_COMMANDS_HELP[language === 'ur' ? 'ur' : 'en'];

  return (
    <div className="space-y-6 pb-14">
      {/* Header Banner */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-400/30 bg-gradient-to-r from-navy-900 via-navy-800 to-navy-900 p-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-500/20 px-3 py-1 text-xs font-bold text-brand-300">
            <AudioLines className="h-4 w-4" aria-hidden="true" />
            <span>BLIND HANDS-FREE VOICE CONTROL MODE</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-4xl">
            {language === 'ur'
              ? 'مکمل وائس کنٹرول موڈ (نابینا افراد کے لیے)'
              : 'Full Voice Control Mode'}
          </h1>
          <p className="muted-text mt-1 text-sm text-slate-300">
            {language === 'ur'
              ? 'بغیر اسکرین دیکھے کیمرہ، ماحول، تحریر، کرنسی، خطرہ اور رنگ سب آواز سے کنٹرول کریں۔'
              : 'Control camera, scene description, OCR, currency, safety hazard scan, and color helper completely by voice or Spacebar.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              setVoiceEngine((prev) => (prev === 'gemini' ? 'auto' : 'gemini'))
            }
            className="min-h-[48px] rounded-2xl border border-white/20 bg-navy-950 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-brand-400"
            title="Switch between Browser SpeechRecognition and Gemini Mic Recording"
          >
            Voice Engine: {voiceEngine === 'gemini' ? 'Gemini Mic (Reliable)' : 'Browser Live + Fallback'}
          </button>

          <button
            type="button"
            onClick={handleToggleContinuous}
            aria-pressed={continuousLoop}
            className={`min-h-[48px] rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
              continuousLoop
                ? 'border-emerald-400 bg-emerald-600 text-white shadow-glow'
                : 'border-white/20 bg-navy-950 text-slate-200 hover:border-brand-400'
            }`}
          >
            {continuousLoop
              ? language === 'ur'
                ? 'مسلسل سننا: آن'
                : 'Auto-Listen Loop: ON'
              : language === 'ur'
                ? 'مسلسل سننا: آف'
                : 'Auto-Listen Loop: OFF'}
          </button>

          <button
            type="button"
            onClick={() => executeVoiceCommand('help')}
            className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:border-brand-400"
          >
            <HelpCircle className="h-4 w-4 text-brand-400" aria-hidden="true" />
            <span>{language === 'ur' ? 'مدد سنیں' : 'Hear Commands'}</span>
          </button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Giant Voice Controller + Live Status */}
        <div className="space-y-5 lg:col-span-7">
          <section className="surface-card flex flex-col items-center rounded-3xl border border-white/15 bg-navy-900/90 p-6 text-center">
            <div className="relative my-3 flex items-center justify-center">
              {listening && (
                <span className="listening-ring absolute h-40 w-40 rounded-full bg-brand-500/40" />
              )}
              <button
                type="button"
                onClick={triggerListen}
                disabled={processing || !speechSupported}
                aria-label={
                  listening
                    ? 'Listening now, press to stop'
                    : 'Press or hit Spacebar to speak a voice command'
                }
                className={`relative flex h-32 w-32 flex-col items-center justify-center rounded-full shadow-2xl transition ${
                  listening
                    ? 'bg-red-600 text-white ring-4 ring-red-300'
                    : 'primary-btn bg-gradient-to-br from-brand-500 to-cyan-500 text-white hover:scale-105'
                } disabled:opacity-50`}
              >
                {listening ? (
                  <MicOff className="h-12 w-12" aria-hidden="true" />
                ) : (
                  <Mic className="h-12 w-12" aria-hidden="true" />
                )}
                <span className="mt-1 text-xs font-extrabold uppercase tracking-wider">
                  {listening ? 'Listening' : 'Speak'}
                </span>
              </button>
            </div>

            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Keyboard Shortcut: Press <kbd className="rounded bg-navy-800 px-2 py-0.5 text-white">Space</kbd> to Speak ·{' '}
              <kbd className="rounded bg-navy-800 px-2 py-0.5 text-white">Esc</kbd> to Stop Speech
            </p>

            {/* Live Spoken Status Box */}
            <div
              role="status"
              aria-live="assertive"
              className="mt-5 w-full rounded-2xl border border-brand-400/30 bg-navy-950/90 p-5 text-left"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-300">
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  {isSpeaking ? 'Speaking Now...' : 'Latest Voice Status / AI Output'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => executeVoiceCommand('repeat')}
                    className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:text-white"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Repeat
                  </button>
                  <button
                    type="button"
                    onClick={() => executeVoiceCommand('stop speaking')}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600/80 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-600"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    Stop
                  </button>
                </div>
              </div>
              {recognizedText && (
                <div className="mb-2.5 rounded-xl border border-white/10 bg-navy-900/90 px-3 py-2 text-xs text-slate-300">
                  <span className="font-bold text-brand-300">Recognized: </span>
                  <span className="text-white">&ldquo;{recognizedText}&rdquo;</span>
                  {recognizedIntent && (
                    <span className="ml-2 rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                      {recognizedIntent}
                    </span>
                  )}
                </div>
              )}
              <p
                dir={language === 'ur' ? 'rtl' : 'ltr'}
                className="text-lg font-medium leading-relaxed text-white"
              >
                {statusBanner}
              </p>
            </div>

            {/* Type-a-command fallback */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualCommand.trim()) return;
                const cmd = manualCommand;
                setManualCommand('');
                executeVoiceCommand(cmd);
              }}
              className="mt-4 flex w-full gap-2"
            >
              <input
                type="text"
                value={manualCommand}
                onChange={(e) => setManualCommand(e.target.value)}
                placeholder={
                  language === 'ur'
                    ? 'یا کمانڈ یہاں لکھیں (مثلاً: ماحول بتائیں)...'
                    : 'Or type any voice command / question (e.g., "Describe surroundings")...'
                }
                aria-label="Type a voice command"
                className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-navy-950 px-4 py-2 text-sm text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={processing || !manualCommand.trim()}
                className="primary-btn flex min-h-[48px] items-center gap-2 rounded-2xl bg-brand-600 px-5 text-sm font-bold text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Run</span>
              </button>
            </form>
          </section>

          {/* One-Tap Large Blind-Friendly Action Grid */}
          <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5">
            <h2 className="mb-3 text-base font-bold text-white">
              {language === 'ur' ? 'فوری وائس ایکشن بٹن' : 'One-Tap Accessible Actions'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => executeVoiceCommand('describe surroundings')}
                disabled={processing}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 text-sm font-bold text-white hover:bg-brand-500 disabled:opacity-60"
              >
                <Eye className="h-5 w-5" aria-hidden="true" />
                <span>{language === 'ur' ? 'ماحول بتائیں' : 'Describe Scene'}</span>
              </button>

              <button
                type="button"
                onClick={() => executeVoiceCommand('safety check')}
                disabled={processing}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-950/50 px-4 py-3 text-sm font-bold text-amber-200 hover:bg-amber-900/60 disabled:opacity-60"
              >
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <span>{language === 'ur' ? 'خطرہ چیک' : 'Safety Scan'}</span>
              </button>

              <button
                type="button"
                onClick={() => executeVoiceCommand('read text')}
                disabled={processing}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:border-brand-400 disabled:opacity-60"
              >
                <BookOpen className="h-5 w-5 text-brand-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'تحریر پڑھیں' : 'Read Text'}</span>
              </button>

              <button
                type="button"
                onClick={() => executeVoiceCommand('check currency')}
                disabled={processing}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:border-emerald-400 disabled:opacity-60"
              >
                <Banknote className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'کرنسی چیک' : 'Check Currency'}</span>
              </button>

              <button
                type="button"
                onClick={() => executeVoiceCommand('what color is this')}
                disabled={processing}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-purple-400/30 bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:border-purple-400 disabled:opacity-60"
              >
                <Palette className="h-5 w-5 text-purple-300" aria-hidden="true" />
                <span>{language === 'ur' ? 'رنگ بتائیں' : 'Color Helper'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  cameraActive ? executeVoiceCommand('stop camera') : executeVoiceCommand('start camera')
                }
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-cyan-400/30 bg-navy-800 px-4 py-3 text-sm font-bold text-cyan-200 hover:border-cyan-400"
              >
                {cameraActive ? (
                  <>
                    <VideoOff className="h-5 w-5" aria-hidden="true" />
                    <span>{language === 'ur' ? 'کیمرہ بند' : 'Stop Camera'}</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>{language === 'ur' ? 'کیمرہ شروع' : 'Start Camera'}</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </div>

        {/* Right: Live Camera Feed + Voice Command Cheat Sheet + Log */}
        <div className="space-y-5 lg:col-span-5">
          <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                {language === 'ur' ? 'کیمرہ / تصویر' : 'Live Camera / Visual Feed'}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  cameraActive
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : previewUrl
                      ? 'bg-brand-500/20 text-brand-300'
                      : 'bg-white/10 text-slate-400'
                }`}
              >
                {cameraActive ? 'Live Camera On' : previewUrl ? 'Snapshot Ready' : 'No Feed'}
              </span>
            </div>

            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-navy-950">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && previewUrl && (
                <img
                  src={previewUrl}
                  alt="Captured snapshot for voice mode"
                  className="h-full w-full object-contain"
                />
              )}
              {!cameraActive && !previewUrl && (
                <p className="px-4 text-center text-xs text-slate-400">
                  Say &ldquo;Start camera&rdquo; or load a sample photo below to snap automatically during voice commands.
                </p>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  stopCameraStream();
                  const url = URL.createObjectURL(file);
                  playShutterCue();
                  onImageCaptured(file, url, null);
                  const msg =
                    language === 'ur'
                      ? 'تصویر اپ لوڈ ہو گئی ہے۔ اب کوئی بھی وائس کمانڈ بولیں۔'
                      : 'Photo uploaded. Say Describe surroundings, Read text, or ask a question.';
                  setStatusBanner(msg);
                  speakAndThen(msg, { allowAutoListen: false });
                  e.target.value = '';
                }}
                className="hidden"
                aria-label="Upload photo in Blind Mode"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-400/40 bg-brand-950/50 px-2.5 py-2 text-xs font-bold text-brand-200 hover:bg-brand-900/60"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{language === 'ur' ? 'تصویر اپ لوڈ' : 'Upload Photo'}</span>
              </button>
              {SAMPLE_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleLoadSample(s)}
                  className="rounded-xl border border-white/10 bg-navy-800/80 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:border-brand-400"
                >
                  {language === 'ur' ? s.titleUr : s.title}
                </button>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5">
            <h2 className="mb-3 text-sm font-bold text-white">
              {language === 'ur' ? 'دستیاب وائس کمانڈز' : 'Voice Commands You Can Say'}
            </h2>
            <ul className="space-y-1.5 text-xs">
              {helpItems.map((item) => (
                <li
                  key={item.phrase}
                  className="flex items-start justify-between gap-2 rounded-lg bg-navy-950/60 px-3 py-1.5"
                >
                  <span className="font-bold text-brand-300">{item.phrase}</span>
                  <span className="muted-text text-right text-slate-300">{item.desc}</span>
                </li>
              ))}
            </ul>
          </section>

          {commandHistory.length > 0 && (
            <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5">
              <h2 className="mb-2 text-sm font-bold text-white">Recent Voice Commands</h2>
              <div className="max-h-40 space-y-2 overflow-y-auto text-xs">
                {commandHistory.map((item) => (
                  <div key={item.id} className="rounded-xl bg-navy-950/70 p-2.5">
                    <div className="flex justify-between text-brand-300">
                      <span className="font-bold">&ldquo;{item.spoken}&rdquo;</span>
                      <span className="text-[10px] uppercase text-slate-400">{item.intent}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-slate-300">{item.reply}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
