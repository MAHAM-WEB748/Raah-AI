/**
 * Browser Web Speech API wrapper + MediaRecorder fallback for Gemini audio transcription.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
let activeAudio = null;

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isAudioRecordingSupported() {
  return (
    typeof window !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia) &&
    typeof window.MediaRecorder !== 'undefined'
  );
}

export function stopSpeaking() {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel edge errors
  }
}

let cachedVoices = [];

function refreshVoices() {
  if (!isSpeechSynthesisSupported()) return [];
  cachedVoices = window.speechSynthesis.getVoices() || [];
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

function pickVoice(language) {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = refreshVoices();
  if (!voices.length) return null;

  if (language === 'ur') {
    return (
      voices.find((v) => v.lang.toLowerCase() === 'ur-pk') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ur')) ||
      voices.find((v) => v.lang.toLowerCase().includes('pk')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      null
    );
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null
  );
}

function hasNativeUrduVoice() {
  const voices = refreshVoices();
  return voices.some((v) => v.lang.toLowerCase().startsWith('ur'));
}

function playBackendTts(text, { language, rate, onStart, onEnd, onError }) {
  try {
    const clipped = String(text).slice(0, 950);
    const url = `${API_BASE}/api/voice/tts?text=${encodeURIComponent(clipped)}&lang=${encodeURIComponent(language)}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.min(Math.max(Number(rate) || 1.0, 0.6), 1.6);
    activeAudio = audio;
    audio.onplay = () => onStart?.();
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      onEnd?.();
    };
    audio.onerror = (e) => {
      if (activeAudio === audio) activeAudio = null;
      onError?.(e);
      onEnd?.();
    };
    audio.play().catch((err) => {
      if (activeAudio === audio) activeAudio = null;
      onError?.(err);
      onEnd?.();
    });
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function speakText(text, { language = 'en', rate = 1.0, onStart, onEnd, onError } = {}) {
  if (!text) {
    onEnd?.();
    return false;
  }

  stopSpeaking();

  // Auto-switch speech language to Urdu if the response itself is in Urdu script
  const effectiveLang = /[\u0600-\u06FF]/.test(text) ? 'ur' : language;

  // On Windows/browsers without a local Urdu voice, SpeechSynthesis drops Urdu script silently.
  // Use backend gTTS MP3 audio so Urdu always speaks aloud clearly.
  if (effectiveLang === 'ur' && !hasNativeUrduVoice()) {
    return playBackendTts(text, { language: 'ur', rate, onStart, onEnd, onError });
  }

  if (!isSpeechSynthesisSupported()) {
    return playBackendTts(text, { language: effectiveLang, rate, onStart, onEnd, onError });
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = effectiveLang === 'ur' ? 'ur-PK' : 'en-US';
  utterance.rate = Math.min(Math.max(Number(rate) || 1.0, 0.6), 1.6);

  const chosenVoice = pickVoice(effectiveLang);
  if (chosenVoice) {
    utterance.voice = chosenVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (e) => {
    if (e?.error !== 'interrupted' && e?.error !== 'canceled') {
      if (effectiveLang === 'ur') {
        playBackendTts(text, { language: 'ur', rate, onStart, onEnd, onError });
        return;
      }
      onError?.(e);
    }
    onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export function startSpeechRecognition({ language = 'en', onResult, onError, onEnd }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onError?.('Speech recognition is not supported in this browser.', 'unsupported');
    onEnd?.();
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = language === 'ur' ? 'ur-PK' : 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let handledError = false;

  recognition.onresult = (event) => {
    const transcript = event?.results?.[0]?.[0]?.transcript || '';
    if (transcript.trim()) {
      onResult?.(transcript.trim());
    }
  };

  recognition.onerror = (event) => {
    handledError = true;
    const code = event?.error || 'unknown';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      onError?.(
        'Microphone permission was denied. Allow mic access in Chrome/Edge or type below.',
        code
      );
    } else if (code === 'no-speech') {
      onError?.('No speech detected. Try speaking closer to the mic or type below.', code);
    } else if (code === 'network') {
      onError?.(
        'Browser cloud speech service is unreachable here (common in VS Code browser).',
        code
      );
    } else {
      onError?.(`Voice input error (${code}). You can type your question instead.`, code);
    }
  };

  recognition.onend = () => {
    onEnd?.(handledError);
  };

  recognition.start();
  return recognition;
}

function pickSupportedAudioMime() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4',
  ];
  if (typeof window.MediaRecorder?.isTypeSupported !== 'function') return '';
  return candidates.find((type) => window.MediaRecorder.isTypeSupported(type)) || '';
}

/**
 * Records microphone audio locally using MediaRecorder with automatic silence detection
 * so Gemini can transcribe English or Urdu even when browser SpeechRecognition fails.
 */
export async function startGeminiAudioRecorder({
  onStarted,
  onAudioReady,
  onError,
  maxDurationMs = 9000,
  silenceMs = 1700,
} = {}) {
  if (!isAudioRecordingSupported()) {
    onError?.(
      'Audio recording is unavailable in this browser. Please open RaahAI in Chrome or Edge, or type below.'
    );
    return null;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const msg =
      err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
        ? 'Microphone access was blocked. If using VS Code Simple Browser, open http://127.0.0.1:5173 in Chrome or Edge and allow microphone access.'
        : `Could not access microphone (${err?.message || 'device error'}). Try opening in Chrome/Edge or typing below.`;
    onError?.(msg);
    return null;
  }

  const mimeType = pickSupportedAudioMime();
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks = [];
  let stopped = false;
  let cancelled = false;
  let silenceTimer = null;
  let maxTimer = null;
  let rafId = null;
  let audioCtx = null;

  const cleanup = () => {
    if (silenceTimer) clearTimeout(silenceTimer);
    if (maxTimer) clearTimeout(maxTimer);
    if (rafId) cancelAnimationFrame(rafId);
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
    stream.getTracks().forEach((t) => t.stop());
  };

  const stopRecording = (shouldCancel = false) => {
    if (stopped) return;
    stopped = true;
    cancelled = shouldCancel;
    if (recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanup();
    }
  };

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  recorder.onstop = () => {
    cleanup();
    if (cancelled) return;
    const finalMime = recorder.mimeType || mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: finalMime });
    if (blob.size < 200) {
      onError?.('Recording was too short or empty. Please speak clearly and try again.');
      return;
    }
    onAudioReady?.(blob);
  };

  recorder.onerror = () => {
    cleanup();
    onError?.('Microphone recording failed. Please type your command instead.');
  };

  // Optional Voice Activity Detection (auto-stop after silence once user speaks)
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let heardSpeech = false;
      let lastSpeechAt = Date.now();
      const startedAt = Date.now();

      const monitor = () => {
        if (stopped) return;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = Math.abs(data[i] - 128);
          if (v > peak) peak = v;
        }
        const now = Date.now();
        if (peak > 8) {
          heardSpeech = true;
          lastSpeechAt = now;
        }
        if (heardSpeech && now - startedAt > 1100 && now - lastSpeechAt > silenceMs) {
          stopRecording();
          return;
        }
        rafId = requestAnimationFrame(monitor);
      };
      rafId = requestAnimationFrame(monitor);
    }
  } catch {
    // VAD optional; maxDurationMs & manual stop still work
  }

  maxTimer = setTimeout(() => stopRecording(false), maxDurationMs);
  recorder.start(250);
  onStarted?.();

  return {
    stop: () => stopRecording(false),
    cancel: () => stopRecording(true),
  };
}
