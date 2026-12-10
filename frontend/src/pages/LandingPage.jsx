import React from 'react';
import {
  ArrowRight,
  AudioLines,
  Banknote,
  BookOpen,
  Camera,
  Eye,
  Globe,
  HeartHandshake,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';

export default function LandingPage({ language, onStartExperience, onNavigate }) {
  const features = [
    {
      icon: Eye,
      title: language === 'ur' ? 'ماحول کی AI وضاحت' : 'AI Scene Understanding',
      desc:
        language === 'ur'
          ? 'کیمرے سے لی گئی تصویر میں موجود اشیاء، لوگ، رکاوٹیں اور حفاظتی نکات آسان الفاظ میں سنیں۔'
          : 'Understand visible objects, people, obstacles, and surroundings in clear conversational speech.',
    },
    {
      icon: BookOpen,
      title: language === 'ur' ? 'اسمارٹ اردو اور انگریزی OCR' : 'Smart OCR — Read Anything',
      desc:
        language === 'ur'
          ? 'کتابیں، ادویات کے ڈبے، مینو، سائن بورڈ اور دستاویزات اردو اور انگریزی میں پڑھیں۔'
          : 'Extract and simplify medicine labels, books, menus, notices, and Urdu/English signboards.',
    },
    {
      icon: Search,
      title: language === 'ur' ? 'اشیاء کی شناخت' : 'Object Recognition',
      desc:
        language === 'ur'
          ? 'پوچھیں کہ سامنے کیا رکھا ہے، بوتل یا کرسی کہاں ہے، یا کوئی سیڑھی نظر آ رہی ہے یا نہیں۔'
          : 'Ask what is in front of you and locate everyday items without guesswork or fake distances.',
    },
    {
      icon: Banknote,
      title: language === 'ur' ? 'پاکستانی کرنسی کی شناخت' : 'Pakistani Currency Mode',
      desc:
        language === 'ur'
          ? '10 سے 5000 روپے تک کے پاکستانی نوٹوں کی بصری شناخت اور شفاف حفاظتی رہنمائی۔'
          : 'Identify visible PKR banknotes with honest confidence notes and verification reminders.',
    },
    {
      icon: Mic,
      title: language === 'ur' ? 'وائس اسسٹنٹ (راہ اے آئی)' : 'Talk to RaahAI',
      desc:
        language === 'ur'
          ? 'اپنی آواز میں سوال پوچھیں، فالو اپ سوالات کریں، اور فوری آواز میں جواب سنیں۔'
          : 'Speak natural follow-up questions about your captured scene in English or Urdu.',
    },
    {
      icon: Globe,
      title: language === 'ur' ? 'پاکستانی ماحول موڈ' : 'Pakistani Environment Mode',
      desc:
        language === 'ur'
          ? 'مقامی دکانوں، رکشہ، اردو سائن بورڈز، ادویات اور روزمرہ پاکستانی ماحول کے مطابق تربیت یافتہ۔'
          : 'Context-aware prompts built for local Pakistani shops, Urdu signs, medicines, and markets.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: language === 'ur' ? 'کیمرہ کھولیں اور تصویر لیں' : 'Point & Capture',
      desc:
        language === 'ur'
          ? 'اپنے فون یا لیپ ٹاپ کے کیمرے سے آس پاس کی تصویر لیں یا فوٹو اپ لوڈ کریں۔'
          : 'Open the accessible camera or upload a photo of your surroundings, label, or banknote.',
    },
    {
      num: '02',
      title: language === 'ur' ? 'Gemini AI تصویر سمجھتا ہے' : 'Gemini Multimodal Analysis',
      desc:
        language === 'ur'
          ? 'گوگل جیمینی تصویر کا باریک بینی سے جائزہ لے کر سادہ اردو یا انگریزی میں جواب تیار کرتا ہے۔'
          : 'Google Gemini analyzes visual cues, readable Urdu/English text, and safety context.',
    },
    {
      num: '03',
      title: language === 'ur' ? 'واضح آواز میں سنیں' : 'Hear & Ask Follow-Ups',
      desc:
        language === 'ur'
          ? 'جواب فوری طور پر آواز میں سنایا جاتا ہے اور آپ مزید سوالات بھی پوچھ سکتے ہیں۔'
          : 'Listen through built-in text-to-speech, pause anytime, or ask follow-up voice questions.',
    },
  ];

  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-navy-900 via-navy-950 to-navy-800 px-6 py-12 shadow-2xl sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-400/30 bg-brand-500/10 px-4 py-1.5 text-sm font-semibold text-brand-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {language === 'ur'
                  ? 'پاکستان کے لیے گوگل جیمینی سے چلنے والا بصارتی معاون'
                  : 'Powered by Google Gemini · Built for Pakistan'}
              </span>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-bold uppercase tracking-widest text-brand-400">
                RaahAI — Your AI-Powered Vision Companion
              </p>
              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
                See the World Through AI.
              </h1>
              {language === 'ur' && (
                <p dir="rtl" className="text-2xl font-bold text-brand-300">
                  اے آئی کی نظر سے دنیا دیکھیں — اردو اور انگریزی میں خود مختار رہنمائی۔
                </p>
              )}
            </div>

            <p className="muted-text max-w-2xl text-lg leading-relaxed text-slate-300">
              {language === 'ur'
                ? 'راہ اے آئی نابینا اور کم بصارت افراد کو کیمرے، جیمینی ملٹی موڈل اے آئی اور آواز کے ذریعے اپنے ماحول، اردو و انگریزی تحریر، ادویات اور پاکستانی کرنسی سمجھنے میں مدد دیتا ہے۔'
                : 'RaahAI empowers blind, low-vision, and elderly users across Pakistan to understand surroundings, read Urdu and English labels, recognize everyday objects, and navigate daily life with greater independence.'}
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={onStartExperience}
                className="primary-btn flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-brand-600 px-7 py-3.5 text-lg font-bold text-white shadow-glow transition hover:bg-brand-500"
              >
                <span>{language === 'ur' ? 'تجربہ شروع کریں' : 'Start Experience'}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>

              <a
                href="#features"
                className="flex min-h-[54px] items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-lg font-semibold text-white transition hover:border-brand-400 hover:bg-white/10"
              >
                <span>{language === 'ur' ? 'خصوصیات دیکھیں' : 'Explore Features'}</span>
              </a>

              <button
                type="button"
                onClick={() => onNavigate('handsfree')}
                className="flex min-h-[54px] items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/40 px-6 py-3.5 text-lg font-bold text-emerald-200 transition hover:bg-emerald-900/50"
              >
                <AudioLines className="h-5 w-5" aria-hidden="true" />
                <span>{language === 'ur' ? 'مکمل وائس کنٹرول موڈ' : 'Blind Voice Mode'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('voice')}
                className="flex min-h-[54px] items-center gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-950/40 px-6 py-3.5 text-lg font-semibold text-cyan-200 transition hover:bg-cyan-900/60"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                <span>{language === 'ur' ? 'آواز سے بات کریں' : 'Talk to RaahAI'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-slate-300">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                Responsible Safety Guardrails
              </span>
              <span className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-brand-400" aria-hidden="true" />
                English & Urdu Speech
              </span>
              <span className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                Privacy-First (No Stored Photos)
              </span>
            </div>
          </div>

          {/* Custom Accessible AI Vision Companion Illustration */}
          <div className="lg:col-span-5">
            <div className="surface-card relative overflow-hidden rounded-3xl border border-white/15 bg-navy-900/90 p-6 shadow-2xl">
              <svg
                viewBox="0 0 420 340"
                className="h-auto w-full"
                role="img"
                aria-label="Illustration of a visually impaired user using RaahAI smartphone vision assistant in Pakistan"
              >
                <defs>
                  <linearGradient id="screenGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#1e3a8a" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </linearGradient>
                  <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.05" />
                  </linearGradient>
                </defs>

                {/* Background city / shop silhouette */}
                <rect x="0" y="0" width="420" height="340" rx="22" fill="#071022" />
                <rect x="240" y="55" width="145" height="190" rx="12" fill="#112247" stroke="#2563eb" strokeOpacity="0.35" />
                <rect x="255" y="72" width="115" height="30" rx="6" fill="#1d4ed8" fillOpacity="0.45" />
                <text x="312" y="92" textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="bold">
                  دوا خانہ / PHARMACY
                </text>

                {/* Table & medicine / cup */}
                <rect x="258" y="175" width="110" height="12" rx="4" fill="#64748b" />
                <rect x="275" y="138" width="34" height="37" rx="5" fill="#38bdf8" />
                <rect x="325" y="148" width="28" height="27" rx="4" fill="#34d399" />

                {/* Vision scan cone */}
                <polygon points="155,155 265,80 265,220" fill="url(#beamGrad)" />

                {/* Person silhouette holding smartphone */}
                <circle cx="88" cy="112" r="26" fill="#93c5fd" />
                <path d="M52 245 C52 178, 124 178, 124 245 Z" fill="#2563eb" />
                {/* White cane */}
                <line x1="65" y1="220" x2="25" y2="315" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
                <circle cx="25" cy="315" r="5" fill="#ef4444" />

                {/* Smartphone with RaahAI */}
                <rect x="122" y="118" width="52" height="88" rx="10" fill="url(#screenGrad)" stroke="#60a5fa" strokeWidth="2.5" />
                <circle cx="148" cy="148" r="12" fill="#3b82f6" fillOpacity="0.3" stroke="#60a5fa" strokeWidth="2" />
                <circle cx="148" cy="148" r="4" fill="#93c5fd" />
                <rect x="132" y="170" width="32" height="5" rx="2.5" fill="#38bdf8" />
                <rect x="132" y="180" width="24" height="5" rx="2.5" fill="#60a5fa" />

                {/* Spoken Audio Wave Badge */}
                <rect x="28" y="258" width="364" height="58" rx="14" fill="#0f1e3d" stroke="#3b82f6" strokeOpacity="0.5" />
                <circle cx="56" cy="287" r="14" fill="#2563eb" />
                <path d="M51 287 L56 282 L56 292 Z" fill="#ffffff" />
                <text x="82" y="282" fill="#93c5fd" fontSize="11" fontWeight="bold">
                  RAAHAI VOICE OUTPUT
                </text>
                <text x="82" y="300" fill="#f8fafc" fontSize="12.5">
                  "Pharmacy sign ahead. Medicine pack on table."
                </text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section id="features" className="space-y-8">
        <div className="space-y-2 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-brand-400">
            {language === 'ur' ? 'اہم خصوصیات' : 'Core Capabilities'}
          </p>
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">
            {language === 'ur'
              ? 'روزمرہ خودمختاری کے لیے ڈیزائن کیا گیا'
              : 'Designed for Real-World Independence'}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="surface-card group rounded-3xl border border-white/10 bg-navy-900/70 p-6 transition hover:-translate-y-1 hover:border-brand-400/50"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-400 transition group-hover:bg-brand-500 group-hover:text-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-bold text-white">{feat.title}</h3>
                <p className="muted-text mt-2 text-sm leading-relaxed text-slate-300">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/60 p-8 sm:p-10">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-brand-400">
            {language === 'ur' ? 'طریقہ کار' : 'How It Works'}
          </p>
          <h2 className="mt-1 text-3xl font-extrabold text-white">
            {language === 'ur' ? 'تین آسان مراحل' : 'Three Simple Steps'}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.num}
              className="rounded-2xl border border-white/10 bg-navy-950/80 p-6"
            >
              <span className="text-3xl font-black text-brand-400">{s.num}</span>
              <h3 className="mt-3 text-xl font-bold text-white">{s.title}</h3>
              <p className="muted-text mt-2 text-sm leading-relaxed text-slate-300">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why RaahAI Matters in Pakistan */}
      <section className="grid items-center gap-8 rounded-3xl border border-brand-400/20 bg-gradient-to-r from-navy-900 to-navy-800 p-8 sm:p-12 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-emerald-300">
            <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            <span>{language === 'ur' ? 'پاکستان میں سماجی اہمیت' : 'Why RaahAI Matters in Pakistan'}</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white">
            {language === 'ur'
              ? 'زبان اور ماحول کی رکاوٹوں کو ختم کرنا'
              : 'Bridging the Accessibility Gap with Local Context'}
          </h2>
          <p className="muted-text text-base leading-relaxed text-slate-300">
            {language === 'ur'
              ? 'پاکستان میں لاکھوں افراد بصارت کی کمزوری کا شکار ہیں، جبکہ زیادہ تر ٹولز اردو سائن بورڈز، مقامی ادویات اور پاکستانی کرنسی کو نہیں سمجھتے۔ راہ اے آئی جدید جیمینی اے آئی کو مقامی ضروریات کے مطابق قابلِ رسائی بناتا ہے۔'
              : 'Millions of blind, low-vision, and elderly citizens in Pakistan navigate streets, pharmacies, markets, and printed Urdu/English documents with tools rarely tailored to local context. RaahAI brings Gemini multimodal intelligence into a free, high-contrast, bilingual voice experience.'}
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:col-span-4">
          <button
            type="button"
            onClick={onStartExperience}
            className="primary-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 text-base font-bold text-white transition hover:bg-brand-500"
          >
            <span>{language === 'ur' ? 'ڈیش بورڈ کھولیں' : 'Launch AI Dashboard'}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="flex min-h-[52px] items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-white/10"
          >
            {language === 'ur' ? 'مزید جانیں' : 'Read Impact & Safety'}
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 pt-8 text-center text-sm text-slate-400">
        <p className="font-semibold text-slate-200">
          RaahAI — Your AI-Powered Vision Companion
        </p>
        <p className="mt-1">
          Assistive AI tool powered by Google Gemini. Not a replacement for a white cane, guide, or independent transaction verification.
        </p>
      </footer>
    </div>
  );
}
