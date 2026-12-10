import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Bot,
  Loader2,
  Pill,
  RotateCw,
  ShieldAlert,
  Square,
  Volume2,
} from 'lucide-react';

export default function ResponsePanel({
  language,
  loading,
  error,
  result,
  isSpeaking,
  onReadAloud,
  onStopSpeaking,
}) {
  const spokenContent = result?.spoken_text || result?.summary || result?.explanation || result?.answer || '';

  return (
    <section
      aria-live="polite"
      aria-label="AI Analysis Response"
      className="surface-card flex flex-col justify-between rounded-3xl border border-white/10 bg-navy-900/80 p-5 shadow-xl"
    >
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/20 text-brand-400">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                {language === 'ur' ? 'راہ اے آئی کا جواب' : 'RaahAI Response'}
              </h2>
              {result?.model_used && (
                <p className="text-xs text-slate-400">
                  Live Gemini ({result.model_used}) · {result.mode?.toUpperCase()}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {spokenContent && (
              <>
                <button
                  type="button"
                  onClick={() => onReadAloud(spokenContent)}
                  className="flex min-h-[42px] items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-500"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'ur' ? 'پڑھ کر سنائیں' : 'Read Aloud'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onReadAloud(spokenContent)}
                  className="flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-navy-800 px-3.5 py-2 text-sm font-semibold text-white transition hover:border-brand-400"
                  aria-label="Repeat reading"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'ur' ? 'دہرائیں' : 'Repeat'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onStopSpeaking}
              disabled={!isSpeaking}
              className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                isSpeaking
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'border border-white/10 bg-navy-800/50 text-slate-500'
              }`}
            >
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{language === 'ur' ? 'رک جائیں' : 'Stop Speaking'}</span>
            </button>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-950/30 px-6 py-12 text-center">
            <Loader2 className="mb-3 h-10 w-10 animate-spin text-brand-400" aria-hidden="true" />
            <p className="text-lg font-semibold text-white">
              {language === 'ur'
                ? 'جیمینی تصویر کا تجزیہ کر رہا ہے...'
                : 'Gemini is analyzing the image...'}
            </p>
            <p className="muted-text mt-1 text-sm text-slate-300">
              {language === 'ur'
                ? 'براہ کرم چند لمحے انتظار کریں'
                : 'Preparing a clear, speech-ready description.'}
            </p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/40 bg-red-950/60 p-5 text-red-100"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-red-400" aria-hidden="true" />
              <div>
                <h3 className="font-bold text-white">
                  {language === 'ur' ? 'مسئلہ پیش آیا' : 'Unable to Complete Analysis'}
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && !result && (
          <div className="rounded-2xl border border-dashed border-white/15 bg-navy-950/60 px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-200">
              {language === 'ur'
                ? 'ابھی کوئی نتیجہ نہیں۔ تصویر لیں اور تجزیہ کا بٹن دبائیں۔'
                : 'No analysis yet. Capture or load an image, then select an AI action.'}
            </p>
            <p className="muted-text mt-2 text-sm text-slate-400">
              {language === 'ur'
                ? 'جواب خودکار آواز میں سنایا جائے گا (اگر آٹو اسپیک فعال ہو)۔'
                : 'Responses will appear here and speak aloud automatically when Auto-Speak is on.'}
            </p>
          </div>
        )}

        {/* Live Result Content */}
        {!loading && !error && result && (
          <div className="space-y-4">
            {/* Currency specific view */}
            {result.mode === 'currency' && (
              <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-950/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Banknote className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                    <span className="text-2xl font-extrabold text-white">
                      {result.denomination}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200">
                    {result.currency_name}
                  </span>
                </div>
                <p
                  dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                  className="text-base leading-relaxed text-slate-100"
                >
                  {result.description}
                </p>
                {result.confidence_note && (
                  <p
                    dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                    className="text-sm text-emerald-200/90"
                  >
                    {result.confidence_note}
                  </p>
                )}
              </div>
            )}

            {/* Currency Conversion specific view */}
            {result.mode === 'currency_convert' && (
              <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-950/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ArrowLeftRight className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                    <span className="text-2xl font-extrabold text-white">
                      {result.amount} {result.from_currency} → {Number(result.converted_amount).toLocaleString()} {result.to_currency}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200">
                    1 {result.from_currency} = {result.exchange_rate} {result.to_currency}
                  </span>
                </div>
                <p
                  dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                  className="text-base leading-relaxed text-slate-100"
                >
                  {result.summary}
                </p>
                <p className="text-xs text-emerald-200/80">
                  Source: {result.source} · Last updated: {result.last_updated}
                </p>
              </div>
            )}

            {/* Medicine Assistant specific view */}
            {result.mode === 'medicine' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Pill className="h-6 w-6 text-cyan-300" aria-hidden="true" />
                      <span className="text-xl font-extrabold text-white">
                        {result.medicine_name}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                        result.confidence === 'high'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      Confidence: {result.confidence}
                    </span>
                  </div>
                  <p
                    dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                    className="mt-3 text-base leading-relaxed text-slate-100"
                  >
                    <strong className="text-cyan-300">
                      {language === 'ur' ? 'عمومی معلومات: ' : 'General Reference Info: '}
                    </strong>
                    {result.general_purpose}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-navy-950/80 p-4">
                  <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                    {language === 'ur' ? 'پیکجنگ سے پڑھی گئی تحریر' : 'Text Read From Packaging'}
                  </h3>
                  <p className="whitespace-pre-wrap text-sm text-slate-200">
                    {result.package_text_read}
                  </p>
                </div>

                {result.warnings && (
                  <div className="rounded-2xl border border-amber-400/30 bg-amber-950/40 p-3.5 text-sm text-amber-100">
                    <strong>{language === 'ur' ? 'انتباہ: ' : 'Warning: '}</strong>
                    {result.warnings}
                  </div>
                )}
              </div>
            )}

            {/* OCR specific view */}
            {result.mode === 'ocr' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-brand-400/30 bg-brand-950/30 p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-bold text-brand-300">
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      {language === 'ur' ? 'سادہ وضاحت' : 'Simple Explanation'}
                    </span>
                    <div className="flex gap-1.5">
                      {(result.detected_languages || []).map((langTag) => (
                        <span
                          key={langTag}
                          className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200"
                        >
                          {langTag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p
                    dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                    className="text-lg leading-relaxed text-white"
                  >
                    {result.explanation}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-navy-950/80 p-4">
                  <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    {language === 'ur' ? 'تصویر سے نکالا گیا متن' : 'Extracted Text'}
                  </h3>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                    {result.extracted_text}
                  </pre>
                </div>
              </div>
            )}

            {/* Scene / Objects / Safety / Colors view */}
            {(result.mode === 'scene' ||
              result.mode === 'objects' ||
              result.mode === 'safety' ||
              result.mode === 'colors') && (
              <div className="rounded-2xl border border-white/10 bg-navy-950/70 p-5">
                <p
                  dir={result.language === 'ur' ? 'rtl' : 'ltr'}
                  className="whitespace-pre-line text-lg leading-relaxed text-white"
                >
                  {result.summary}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Responsible AI & Safety Disclaimer */}
      {result && (result.medical_disclaimer || result.safety_notice || result.disclaimer) && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-950/40 px-4 py-3 text-xs leading-relaxed text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <p dir={result.language === 'ur' ? 'rtl' : 'ltr'}>
            {result.medical_disclaimer || result.disclaimer || result.safety_notice}
          </p>
        </div>
      )}
    </section>
  );
}
