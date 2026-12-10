import React from 'react';
import {
  Cpu,
  Globe,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export default function AboutPage({ language, onNavigate }) {
  const stack = [
    { name: 'React.js + Vite + Tailwind CSS', role: 'Accessible, responsive, high-contrast interface' },
    { name: 'Python + FastAPI + Pydantic', role: 'Validated REST APIs and secure image handling' },
    { name: 'Google Gen AI SDK (Gemini)', role: 'Multimodal vision, bilingual OCR, currency & Q&A' },
    { name: 'Web Speech API + SpeechSynthesis', role: 'Hands-free voice input & spoken feedback' },
    { name: 'SQLite', role: 'Local accessibility preferences & opt-in history' },
  ];

  return (
    <div className="space-y-10 pb-16">
      <section className="surface-card rounded-3xl border border-white/10 bg-gradient-to-br from-navy-900 to-navy-800 p-8 sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-500/15 px-3.5 py-1 text-xs font-bold text-brand-300">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>ABOUT & SOCIAL IMPACT</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-5xl">
          {language === 'ur'
            ? 'پاکستان میں بصارتی خودمختاری کا مشن'
            : 'Building Accessible Independence for Pakistan'}
        </h1>
        <p className="muted-text mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">
          {language === 'ur'
            ? 'راہ اے آئی (RaahAI) کا مقصد نابینا، کم بصارت اور بزرگ افراد کو جدید مصنوعی ذہانت کے ذریعے روزمرہ زندگی میں زیادہ خود مختار بنانا ہے۔'
            : 'RaahAI was created to bridge the everyday accessibility gap faced by blind, low-vision, elderly, and print-impaired people in Pakistan — turning any smartphone or laptop camera into a calm, bilingual AI companion.'}
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-6">
          <HeartHandshake className="mb-3 h-8 w-8 text-brand-400" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white">The Accessibility Challenge</h2>
          <p className="muted-text mt-2 text-sm leading-relaxed text-slate-300">
            Millions of citizens with visual impairments encounter daily barriers when reading medicine dosages, distinguishing banknotes, identifying objects on a desk, or understanding unfamiliar rooms and street signage. Most mainstream tools lack Urdu fluency and Pakistani environmental awareness.
          </p>
        </div>

        <div className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-6">
          <Globe className="mb-3 h-8 w-8 text-emerald-400" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white">Our Pakistan-Focused Approach</h2>
          <p className="muted-text mt-2 text-sm leading-relaxed text-slate-300">
            RaahAI pairs Google Gemini multimodal reasoning with carefully engineered prompts supporting both English and Urdu (اردو), local medicine boxes, Urdu/English signboards, Pakistani Rupee notes, and everyday scenes — while always grounding descriptions strictly in visible evidence.
          </p>
        </div>
      </div>

      {/* Technology Used */}
      <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-2.5">
          <Cpu className="h-6 w-6 text-brand-400" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-white">Technology Architecture</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stack.map((item) => (
            <div
              key={item.name}
              className="rounded-2xl border border-white/10 bg-navy-950/70 p-4"
            >
              <h3 className="font-bold text-white">{item.name}</h3>
              <p className="muted-text mt-1 text-xs text-slate-400">{item.role}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Responsible AI & Privacy */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="surface-card rounded-3xl border border-amber-400/30 bg-amber-950/30 p-6">
          <ShieldCheck className="mb-3 h-7 w-7 text-amber-400" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white">Safety & Responsible AI</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-amber-100/90">
            <li>Assistive information tool only — never replaces a white cane, guide, or human help.</li>
            <li>Never gives unsafe street-crossing commands like &ldquo;cross now&rdquo; or fabricated exact distances.</li>
            <li>Currency mode clearly states it cannot authenticate genuine vs. counterfeit banknotes.</li>
          </ul>
        </div>

        <div className="surface-card rounded-3xl border border-emerald-400/30 bg-emerald-950/30 p-6">
          <Lock className="mb-3 h-7 w-7 text-emerald-400" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white">Privacy-First Design</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-emerald-100/90">
            <li>Camera frames are processed transiently in isolated memory/temp folders and deleted immediately.</li>
            <li>Images are never uploaded automatically without an explicit user action.</li>
            <li>Local SQLite history saving is off by default and can be cleared in one click.</li>
          </ul>
        </div>
      </section>

      <div className="text-center">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="primary-btn rounded-2xl bg-brand-600 px-8 py-4 text-lg font-bold text-white shadow-glow transition hover:bg-brand-500"
        >
          Try RaahAI Dashboard Now
        </button>
      </div>
    </div>
  );
}
