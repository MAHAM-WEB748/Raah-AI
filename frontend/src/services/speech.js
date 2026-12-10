/**
 * Browser Web Speech API wrapper + MediaRecorder fallback for Gemini audio transcription.
 */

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
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel edge errors
  }
}

function pickVoice(language) {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  if (language === 'ur') {
    return (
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

export function speakText(text, { language = 'en', rate = 1.0, onStart, onEnd, onError } = {}) {
  if (!text || !isSpeechSynthesisSupported()) {
    onEnd?.();
    return false;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'ur' ? 'ur-PK' : 'en-US';
  utterance.rate = Math.min(Math.max(Number(rate) || 1.0, 0.6), 1.6);

  const chosenVoice = pickVoice(language);
  if (chosenVoice) {
    utterance.voice = chosenVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (e) => {
    if (e?.error !== 'interrupted' && e?.error !== 'canceled') {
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

  const stopRecording = () => {
    if (stopped) return;
    stopped = true;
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

  maxTimer = setTimeout(stopRecording, maxDurationMs);
  recorder.start(250);
  onStarted?.();

  return { stop: stopRecording };
}
