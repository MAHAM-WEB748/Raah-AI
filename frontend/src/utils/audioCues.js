/**
 * Web Audio API sound cues (earcons) for blind & low-vision users.
 * Requires zero external audio assets and fails silently if audio is blocked.
 */

let sharedAudioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(freq, durationMs, type = 'sine', volume = 0.08, delayMs = 0) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000);
  } catch {
    // Ignore audio context restriction errors
  }
}

export function playListeningCue() {
  playTone(520, 90, 'sine', 0.08, 0);
  playTone(760, 120, 'sine', 0.08, 95);
}

export function playShutterCue() {
  playTone(920, 45, 'triangle', 0.09, 0);
  playTone(440, 60, 'triangle', 0.06, 55);
}

export function playThinkingCue() {
  playTone(440, 80, 'sine', 0.05, 0);
}

export function playSuccessCue() {
  playTone(587, 90, 'sine', 0.07, 0);
  playTone(880, 140, 'sine', 0.07, 95);
}

export function playErrorCue() {
  playTone(260, 160, 'sawtooth', 0.05, 0);
  playTone(190, 200, 'sawtooth', 0.05, 170);
}
