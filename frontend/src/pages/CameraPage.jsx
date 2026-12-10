import React, { useState } from 'react';
import { Banknote, BookOpen, Eye, Search, Sparkles } from 'lucide-react';
import CameraPanel from '../components/CameraPanel';
import ResponsePanel from '../components/ResponsePanel';
import {
  describeSurroundings,
  readTextOCR,
  recognizeCurrency,
  recognizeObjects,
} from '../services/api';

export default function CameraPage({
  language,
  preferences,
  capturedFile,
  previewUrl,
  sampleBadge,
  onImageCaptured,
  onClearImage,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) {
  const [selectedMode, setSelectedMode] = useState('scene');
  const [objectPrompt, setObjectPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const modes = [
    { id: 'scene', label: language === 'ur' ? 'ماحول کی وضاحت' : 'Scene Understanding', icon: Eye },
    { id: 'ocr', label: language === 'ur' ? 'تحریر پڑھیں' : 'Smart OCR', icon: BookOpen },
    { id: 'objects', label: language === 'ur' ? 'اشیاء کی شناخت' : 'Object Finder', icon: Search },
    { id: 'currency', label: language === 'ur' ? 'پاکستانی کرنسی' : 'PKR Currency', icon: Banknote },
  ];

  const handleAnalyze = async () => {
    if (!capturedFile) {
      const msg =
        language === 'ur'
          ? 'براہ کرم پہلے تصویر کھینچیں یا اپ لوڈ کریں۔'
          : 'Please capture or upload an image first before clicking Analyze Image.';
      setError(msg);
      onSpeak(msg);
      return;
    }

    setError('');
    setLoading(true);
    try {
      let data;
      if (selectedMode === 'ocr') {
        data = await readTextOCR({
          imageFile: capturedFile,
          language,
          pakistaniContext: preferences.pakistani_context,
        });
      } else if (selectedMode === 'objects') {
        data = await recognizeObjects({
          imageFile: capturedFile,
          question: objectPrompt,
          language,
          pakistaniContext: preferences.pakistani_context,
        });
      } else if (selectedMode === 'currency') {
        data = await recognizeCurrency({
          imageFile: capturedFile,
          language,
        });
      } else {
        data = await describeSurroundings({
          imageFile: capturedFile,
          language,
          pakistaniContext: preferences.pakistani_context,
        });
      }
      setResult(data);
      if (preferences.auto_speak && data?.spoken_text) {
        onSpeak(data.spoken_text);
      }
    } catch (err) {
      setError(err?.message || 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-white">
            {language === 'ur' ? 'کیمرہ تجربہ' : 'Dedicated Camera Experience'}
          </h1>
          <p className="muted-text mt-1 text-sm text-slate-300">
            {language === 'ur'
              ? 'لائیو کیمرہ شروع کریں، تصویر کھینچیں، اور تجزیہ کا موڈ منتخب کریں۔'
              : 'Start Camera, Capture, Retake, or Clear — then run Gemini analysis.'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <CameraPanel
            language={language}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            sampleBadge={sampleBadge}
            onImageCaptured={onImageCaptured}
            onClearImage={() => {
              onClearImage();
              setResult(null);
              setError('');
            }}
            onAnnounce={(msg) => preferences.auto_speak && onSpeak(msg)}
          />

          <section className="surface-card space-y-4 rounded-3xl border border-white/10 bg-navy-900/80 p-5">
            <h2 className="text-base font-bold text-white">
              {language === 'ur' ? 'تجزیہ کا طریقہ منتخب کریں' : 'Select Analysis Mode'}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {modes.map((m) => {
                const Icon = m.icon;
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`flex min-h-[48px] items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                      active
                        ? 'border-brand-400 bg-brand-600 text-white shadow-glow'
                        : 'border-white/10 bg-navy-950/60 text-slate-300 hover:border-brand-400/50 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {selectedMode === 'objects' && (
              <input
                type="text"
                value={objectPrompt}
                onChange={(e) => setObjectPrompt(e.target.value)}
                placeholder="Ask about a specific object (optional)..."
                className="min-h-[46px] w-full rounded-xl border border-white/15 bg-navy-950 px-4 py-2 text-sm text-white placeholder-slate-500"
              />
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={loading}
              className="primary-btn flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-brand-600 px-6 py-3.5 text-lg font-extrabold text-white shadow-glow transition hover:bg-brand-500 disabled:opacity-60"
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>
                {loading
                  ? 'Analyzing...'
                  : language === 'ur'
                    ? 'تصویر کا تجزیہ کریں'
                    : 'Analyze Image'}
              </span>
            </button>
          </section>
        </div>

        <div className="lg:col-span-5">
          <ResponsePanel
            language={language}
            loading={loading}
            error={error}
            result={result}
            isSpeaking={isSpeaking}
            onReadAloud={onSpeak}
            onStopSpeaking={onStopSpeaking}
          />
        </div>
      </div>
    </div>
  );
}
