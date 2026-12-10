import React, { useState } from 'react';
import {
  Accessibility,
  ArrowLeftRight,
  AudioLines,
  Banknote,
  BookOpen,
  CheckCircle2,
  Eye,
  Globe,
  Mic,
  Palette,
  Pill,
  Search,
  ServerCrash,
  ShieldAlert,
  Sliders,
  Trash2,
  Volume2,
} from 'lucide-react';
import CameraPanel from '../components/CameraPanel';
import ResponsePanel from '../components/ResponsePanel';
import {
  analyzeMedicine,
  convertCurrency,
  describeSurroundings,
  identifyColors,
  readTextOCR,
  recognizeCurrency,
  recognizeObjects,
  scanSafetyHazards,
} from '../services/api';

export default function DashboardPage({
  language,
  onChangeLanguage,
  preferences,
  onUpdatePreferences,
  onClearHistory,
  healthStatus,
  capturedFile,
  previewUrl,
  sampleBadge,
  onImageCaptured,
  onClearImage,
  onNavigate,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) {
  const [objectQuestion, setObjectQuestion] = useState('');
  const [medicineQuestion, setMedicineQuestion] = useState('');
  const [convAmount, setConvAmount] = useState('100');
  const [convFrom, setConvFrom] = useState('USD');
  const [convTo, setConvTo] = useState('PKR');
  const [convTextQuery, setConvTextQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [historyClearedMsg, setHistoryClearedMsg] = useState('');

  const requireImage = () => {
    if (!capturedFile) {
      const msg =
        language === 'ur'
          ? 'پہلے کیمرے سے تصویر لیں، اپ لوڈ کریں، یا نیچے سے نمونہ تصویر منتخب کریں۔'
          : 'Please capture an image, upload a photo, or select a sample scenario first.';
      setError(msg);
      onSpeak(msg);
      return false;
    }
    return true;
  };

  const runAction = async (fn) => {
    if (!requireImage()) return;
    setError('');
    setLoading(true);
    try {
      const data = await fn();
      setResult(data);
      if (preferences.auto_speak && data?.spoken_text) {
        onSpeak(data.spoken_text);
      }
    } catch (err) {
      const errMsg = err?.message || 'Failed to reach RaahAI backend.';
      setError(errMsg);
      if (preferences.auto_speak) {
        onSpeak(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDescribe = () =>
    runAction(() =>
      describeSurroundings({
        imageFile: capturedFile,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );

  const handleReadText = () =>
    runAction(() =>
      readTextOCR({
        imageFile: capturedFile,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );

  const handleRecognizeObject = () =>
    runAction(() =>
      recognizeObjects({
        imageFile: capturedFile,
        question: objectQuestion,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );

  const handleCurrency = () =>
    runAction(() =>
      recognizeCurrency({
        imageFile: capturedFile,
        language,
      })
    );

  const handleSafetyScan = () =>
    runAction(() =>
      scanSafetyHazards({
        imageFile: capturedFile,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );

  const handleColorHelper = () =>
    runAction(() =>
      identifyColors({
        imageFile: capturedFile,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );

  const runDirectAction = async (fn) => {
    setError('');
    setLoading(true);
    try {
      const data = await fn();
      setResult(data);
      if (preferences.auto_speak && data?.spoken_text) {
        onSpeak(data.spoken_text);
      }
    } catch (err) {
      const errMsg = err?.message || 'Failed to reach RaahAI backend.';
      setError(errMsg);
      if (preferences.auto_speak) {
        onSpeak(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeMedicine = () => {
    if (!capturedFile && !medicineQuestion.trim()) {
      const msg =
        language === 'ur'
          ? 'دوائی کا نام لکھیں یا پیکجنگ کی تصویر منتخب کریں۔'
          : 'Enter a medicine name/question or capture a medicine packaging photo first.';
      setError(msg);
      onSpeak(msg);
      return;
    }
    runDirectAction(() =>
      analyzeMedicine({
        imageFile: capturedFile,
        query: medicineQuestion,
        language,
        pakistaniContext: preferences.pakistani_context,
      })
    );
  };

  const handleConvertCurrency = (useNaturalText = false) => {
    if (useNaturalText) {
      if (!convTextQuery.trim()) return;
      runDirectAction(() => convertCurrency({ query: convTextQuery, language }));
      return;
    }
    const amt = parseFloat(convAmount);
    if (!amt || amt <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }
    runDirectAction(() =>
      convertCurrency({
        amount: amt,
        fromCurrency: convFrom,
        toCurrency: convTo,
        language,
      })
    );
  };

  const handleClearSavedHistory = async () => {
    const msg = await onClearHistory();
    setHistoryClearedMsg(msg);
    setTimeout(() => setHistoryClearedMsg(''), 4000);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome & Backend Status Banner */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-navy-900 to-navy-800 p-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            {language === 'ur'
              ? 'راہ اے آئی ڈیش بورڈ میں خوش آمدید'
              : 'Welcome to RaahAI Vision Dashboard'}
          </h1>
          <p className="muted-text mt-1 text-sm text-slate-300">
            {language === 'ur'
              ? 'کیمرے سے تصویر لیں اور نیچے موجود آسان بٹنوں سے جیمینی AI کی مدد لیں۔'
              : 'Capture or load an image, then select any assistive Gemini vision mode below.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {healthStatus ? (
            <div
              className={`flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-semibold ${
                healthStatus.gemini_configured
                  ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200'
                  : 'border-amber-400/40 bg-amber-950/70 text-amber-200'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {healthStatus.gemini_configured
                  ? `Gemini Ready (${healthStatus.active_model || healthStatus.configured_model})`
                  : 'API Key Needed in backend/.env'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl border border-red-400/40 bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-200">
              <ServerCrash className="h-4 w-4" aria-hidden="true" />
              <span>Backend Offline (Start FastAPI on :8000)</span>
            </div>
          )}

          {/* Language Selector */}
          <div className="flex items-center rounded-2xl border border-white/15 bg-navy-950 p-1">
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                language === 'en' ? 'bg-brand-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('ur')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                language === 'ur' ? 'bg-brand-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              اردو (Urdu)
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Camera + Quick Actions */}
        <div className="space-y-6 lg:col-span-6">
          <CameraPanel
            language={language}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            sampleBadge={sampleBadge}
            onImageCaptured={onImageCaptured}
            onClearImage={onClearImage}
            onAnnounce={(msg) => preferences.auto_speak && onSpeak(msg)}
          />

          {/* Primary Accessible Action Buttons */}
          <section
            aria-label="AI Vision Actions"
            className="surface-card space-y-4 rounded-3xl border border-white/10 bg-navy-900/80 p-5"
          >
            <h2 className="text-lg font-bold text-white">
              {language === 'ur' ? 'AI معاون موڈ منتخب کریں' : 'Choose an AI Action'}
            </h2>

            <button
              type="button"
              onClick={handleDescribe}
              disabled={loading}
              className="primary-btn flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-brand-600 to-blue-500 px-6 py-4 text-lg font-extrabold text-white shadow-glow transition hover:from-brand-500 hover:to-blue-400 disabled:opacity-60"
            >
              <Eye className="h-6 w-6" aria-hidden="true" />
              <span>
                {language === 'ur' ? 'میرے ماحول کی وضاحت کریں' : 'Describe My Surroundings'}
              </span>
            </button>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleReadText}
                disabled={loading}
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-brand-400/30 bg-navy-800 px-4 py-3 text-base font-bold text-white transition hover:border-brand-400 hover:bg-navy-700 disabled:opacity-60"
              >
                <BookOpen className="h-5 w-5 text-brand-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'تحریر پڑھیں (OCR)' : 'Read Text'}</span>
              </button>

              <button
                type="button"
                onClick={handleCurrency}
                disabled={loading}
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-emerald-400/30 bg-navy-800 px-4 py-3 text-base font-bold text-white transition hover:border-emerald-400 hover:bg-navy-700 disabled:opacity-60"
              >
                <Banknote className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'پاکستانی کرنسی' : 'Pakistani Currency'}</span>
              </button>

              <button
                type="button"
                onClick={handleSafetyScan}
                disabled={loading}
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-950/40 px-4 py-3 text-base font-bold text-amber-200 transition hover:border-amber-400 hover:bg-amber-900/50 disabled:opacity-60"
              >
                <ShieldAlert className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'خطرہ و رکاوٹ چیک' : 'Safety & Hazard Scan'}</span>
              </button>

              <button
                type="button"
                onClick={handleColorHelper}
                disabled={loading}
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-purple-400/30 bg-navy-800 px-4 py-3 text-base font-bold text-white transition hover:border-purple-400 hover:bg-navy-700 disabled:opacity-60"
              >
                <Palette className="h-5 w-5 text-purple-300" aria-hidden="true" />
                <span>{language === 'ur' ? 'رنگ اور لباس' : 'Color Helper'}</span>
              </button>
            </div>

            {/* Object Recognition with optional prompt */}
            <div className="space-y-2 rounded-2xl border border-white/10 bg-navy-950/60 p-3.5">
              <label htmlFor="object-query" className="block text-xs font-semibold text-slate-300">
                {language === 'ur'
                  ? 'کسی خاص چیز کے بارے میں پوچھیں (اختیاری)'
                  : 'Optional Object Question (e.g., "Where is the chair?" or "Is there a staircase?")'}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="object-query"
                  type="text"
                  value={objectQuestion}
                  onChange={(e) => setObjectQuestion(e.target.value)}
                  placeholder={
                    language === 'ur' ? 'مثلاً: پانی کی بوتل کہاں ہے؟' : 'What is in front of me?'
                  }
                  className="min-h-[46px] flex-1 rounded-xl border border-white/15 bg-navy-900 px-3.5 py-2 text-sm text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={handleRecognizeObject}
                  disabled={loading}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-cyan-500 disabled:opacity-60"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'ur' ? 'اشیاء پہچانیں' : 'Recognize Object'}</span>
                </button>
              </div>
            </div>

            {/* Medicine Assistant */}
            <div className="space-y-2 rounded-2xl border border-cyan-400/25 bg-navy-950/60 p-3.5">
              <label htmlFor="medicine-query" className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                <Pill className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span>
                  {language === 'ur'
                    ? 'دوائی اسسٹنٹ (نام لکھیں یا تصویر سے پیکجنگ پڑھیں)'
                    : 'Medicine Assistant (ask by name or analyze attached packaging photo)'}
                </span>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="medicine-query"
                  type="text"
                  value={medicineQuestion}
                  onChange={(e) => setMedicineQuestion(e.target.value)}
                  placeholder={
                    language === 'ur' ? 'مثلاً: Panadol کس لیے ہے؟' : 'e.g., What is Panadol Extra used for?'
                  }
                  className="min-h-[46px] flex-1 rounded-xl border border-white/15 bg-navy-900 px-3.5 py-2 text-sm text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={handleAnalyzeMedicine}
                  disabled={loading}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-cyan-700 px-5 py-2 text-sm font-bold text-white transition hover:bg-cyan-600 disabled:opacity-60"
                >
                  <Pill className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'ur' ? 'دوائی چیک' : 'Check Medicine'}</span>
                </button>
              </div>
            </div>

            {/* Live Currency Converter */}
            <div className="space-y-2.5 rounded-2xl border border-emerald-400/25 bg-navy-950/60 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                <ArrowLeftRight className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>
                  {language === 'ur'
                    ? 'لائیو کرنسی کنورٹر (USD, PKR, GBP, EUR, SAR, AED)'
                    : 'Live Currency Converter (USD, PKR, GBP, EUR, SAR, AED)'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  aria-label="Currency amount"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-navy-900 px-3 py-2 text-sm font-bold text-white"
                />
                <select
                  value={convFrom}
                  onChange={(e) => setConvFrom(e.target.value)}
                  aria-label="From currency"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-navy-900 px-3 py-2 text-sm font-bold text-white"
                >
                  {['USD', 'PKR', 'GBP', 'EUR', 'SAR', 'AED'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={convTo}
                  onChange={(e) => setConvTo(e.target.value)}
                  aria-label="To currency"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-navy-900 px-3 py-2 text-sm font-bold text-white"
                >
                  {['PKR', 'USD', 'GBP', 'EUR', 'SAR', 'AED'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleConvertCurrency(false)}
                  disabled={loading}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                >
                  {language === 'ur' ? 'تبدیل کریں' : 'Convert'}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={convTextQuery}
                  onChange={(e) => setConvTextQuery(e.target.value)}
                  placeholder="Or ask: Convert 100 USD to PKR / 5000 PKR to USD"
                  aria-label="Natural currency conversion query"
                  className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-navy-900 px-3 py-1.5 text-xs text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => handleConvertCurrency(true)}
                  disabled={loading || !convTextQuery.trim()}
                  className="min-h-[42px] rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-3.5 text-xs font-bold text-emerald-200 disabled:opacity-50"
                >
                  Ask Rate
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onNavigate('handsfree')}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-brand-400/50 bg-brand-950/60 px-3 py-3 text-xs font-extrabold text-brand-200 transition hover:bg-brand-900/70"
              >
                <AudioLines className="h-4 w-4 text-brand-400" aria-hidden="true" />
                <span>
                  {language === 'ur'
                    ? 'بلائنڈ وائس موڈ'
                    : 'Blind Voice Mode'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('parkinsons')}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-purple-400/40 bg-purple-950/40 px-3 py-3 text-xs font-extrabold text-purple-200 transition hover:bg-purple-900/50"
              >
                <Accessibility className="h-4 w-4 text-purple-300" aria-hidden="true" />
                <span>
                  {language === 'ur'
                    ? 'پارکنسنز موڈ'
                    : "Parkinson's Mode"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('voice')}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-cyan-950/40 px-3 py-3 text-xs font-bold text-cyan-200 transition hover:bg-cyan-900/60"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>
                  {language === 'ur'
                    ? 'وائس چیٹ'
                    : 'Voice Chat'}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: AI Response + Accessibility Settings */}
        <div className="space-y-6 lg:col-span-6">
          <ResponsePanel
            language={language}
            loading={loading}
            error={error}
            result={result}
            isSpeaking={isSpeaking}
            onReadAloud={onSpeak}
            onStopSpeaking={onStopSpeaking}
          />

          {/* Context & Accessibility Preferences Card */}
          <section
            aria-label="Accessibility and Environment Settings"
            className="surface-card space-y-4 rounded-3xl border border-white/10 bg-navy-900/80 p-5"
          >
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-brand-400" aria-hidden="true" />
              <h2 className="text-lg font-bold text-white">
                {language === 'ur' ? 'رسائی اور ماحول کی ترتیبات' : 'Accessibility & Context Controls'}
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-navy-950/60 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Globe className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>
                    {language === 'ur' ? 'پاکستانی ماحول موڈ' : 'Pakistani Environment Mode'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.pakistani_context}
                  onChange={(e) =>
                    onUpdatePreferences({ ...preferences, pakistani_context: e.target.checked })
                  }
                  className="h-5 w-5 accent-brand-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-navy-950/60 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Volume2 className="h-4 w-4 text-brand-400" aria-hidden="true" />
                  <span>{language === 'ur' ? 'خودکار آواز (Auto-Speak)' : 'Auto-Speak Results'}</span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.auto_speak}
                  onChange={(e) =>
                    onUpdatePreferences({ ...preferences, auto_speak: e.target.checked })
                  }
                  className="h-5 w-5 accent-brand-500"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-white/10 bg-navy-950/60 px-4 py-3">
              <div className="mb-1 flex items-center justify-between text-sm font-semibold text-white">
                <label htmlFor="speech-rate">
                  {language === 'ur' ? 'آواز کی رفتار' : 'Speech Playback Speed'}
                </label>
                <span className="text-brand-300">{preferences.speech_rate.toFixed(1)}x</span>
              </div>
              <input
                id="speech-rate"
                type="range"
                min="0.6"
                max="1.5"
                step="0.1"
                value={preferences.speech_rate}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    speech_rate: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-brand-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={preferences.save_history}
                  onChange={(e) =>
                    onUpdatePreferences({ ...preferences, save_history: e.target.checked })
                  }
                  className="h-4 w-4 accent-brand-500"
                />
                <span>Save text summaries locally (images are never stored)</span>
              </label>

              <button
                type="button"
                onClick={handleClearSavedHistory}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-800 px-3 py-1.5 font-semibold text-slate-200 transition hover:border-red-400 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Session History</span>
              </button>
            </div>

            {historyClearedMsg && (
              <p className="text-xs font-semibold text-emerald-300">{historyClearedMsg}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
