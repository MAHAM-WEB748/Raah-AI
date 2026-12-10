/**
 * Centralized API client for communicating with the RaahAI FastAPI backend.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function handleResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { detail: await response.text() };

  if (!response.ok) {
    const message =
      data?.detail ||
      data?.message ||
      `Request failed with status ${response.status}.`;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function getHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse(res);
}

export async function describeSurroundings({ imageFile, language = 'en', pakistaniContext = true }) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));

  const res = await fetch(`${API_BASE}/api/vision/describe`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function recognizeObjects({
  imageFile,
  question = '',
  language = 'en',
  pakistaniContext = true,
}) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('question', question);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));

  const res = await fetch(`${API_BASE}/api/vision/objects`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function readTextOCR({ imageFile, language = 'en', pakistaniContext = true }) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));

  const res = await fetch(`${API_BASE}/api/ocr/read`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function recognizeCurrency({ imageFile, language = 'en' }) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('language', language);

  const res = await fetch(`${API_BASE}/api/currency/recognize`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function scanSafetyHazards({ imageFile, language = 'en', pakistaniContext = true }) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));

  const res = await fetch(`${API_BASE}/api/vision/safety`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function identifyColors({ imageFile, language = 'en', pakistaniContext = true }) {
  const form = new FormData();
  form.append('image', imageFile);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));

  const res = await fetch(`${API_BASE}/api/vision/colors`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function askVoiceAssistant({
  question,
  imageFile = null,
  language = 'en',
  pakistaniContext = true,
  historyContext = '',
}) {
  const form = new FormData();
  form.append('question', question);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));
  form.append('history_context', historyContext);
  if (imageFile) {
    form.append('image', imageFile);
  }

  const res = await fetch(`${API_BASE}/api/voice/ask`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function transcribeVoiceAudio({ audioBlob, language = 'en' }) {
  const form = new FormData();
  const ext = audioBlob.type?.includes('ogg')
    ? 'ogg'
    : audioBlob.type?.includes('mp4')
      ? 'mp4'
      : 'webm';
  form.append('audio', audioBlob, `voice.${ext}`);
  form.append('language', language);

  const res = await fetch(`${API_BASE}/api/voice/transcribe`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function analyzeMedicine({
  imageFile = null,
  query = '',
  language = 'en',
  pakistaniContext = true,
}) {
  const form = new FormData();
  form.append('query', query);
  form.append('language', language);
  form.append('pakistani_context', String(pakistaniContext));
  if (imageFile) {
    form.append('image', imageFile);
  }

  const res = await fetch(`${API_BASE}/api/medicine/analyze`, {
    method: 'POST',
    body: form,
  });
  return handleResponse(res);
}

export async function convertCurrency({
  amount = null,
  fromCurrency = null,
  toCurrency = null,
  query = '',
  language = 'en',
}) {
  const res = await fetch(`${API_BASE}/api/currency/convert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount,
      from_currency: fromCurrency,
      to_currency: toCurrency,
      query,
      language,
    }),
  });
  return handleResponse(res);
}

export async function getCurrencyRates(base = 'USD') {
  const res = await fetch(`${API_BASE}/api/currency/rates?base=${encodeURIComponent(base)}`);
  return handleResponse(res);
}

export async function getPreferences() {
  const res = await fetch(`${API_BASE}/api/preferences`);
  return handleResponse(res);
}

export async function updatePreferences(prefs) {
  const res = await fetch(`${API_BASE}/api/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(prefs),
  });
  return handleResponse(res);
}

export async function getHistory() {
  const res = await fetch(`${API_BASE}/api/history`);
  return handleResponse(res);
}

export async function clearHistory() {
  const res = await fetch(`${API_BASE}/api/history`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}
