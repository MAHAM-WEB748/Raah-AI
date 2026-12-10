import React from 'react';
import {
  Accessibility,
  AudioLines,
  Camera,
  Contrast,
  Eye,
  Home,
  Info,
  Languages,
  LayoutDashboard,
  Mic,
  Square,
  Type,
} from 'lucide-react';

export default function Navbar({
  currentPage,
  onNavigate,
  language,
  onToggleLanguage,
  highContrast,
  onToggleHighContrast,
  largeText,
  onToggleLargeText,
  isSpeaking,
  onEmergencyStop,
}) {
  const navItems = [
    { id: 'landing', label: language === 'ur' ? 'ہوم' : 'Home', icon: Home },
    { id: 'dashboard', label: language === 'ur' ? 'ڈیش بورڈ' : 'Dashboard', icon: LayoutDashboard },
    { id: 'handsfree', label: language === 'ur' ? 'بلائنڈ وائس موڈ' : 'Blind Mode', icon: AudioLines },
    { id: 'parkinsons', label: language === 'ur' ? 'پارکنسنز موڈ' : "Parkinson's", icon: Accessibility },
    { id: 'camera', label: language === 'ur' ? 'کیمرہ' : 'Camera', icon: Camera },
    { id: 'voice', label: language === 'ur' ? 'وائس اسسٹنٹ' : 'Voice', icon: Mic },
    { id: 'about', label: language === 'ur' ? 'تعارف و اثرات' : 'About', icon: Info },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-navy-950/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-3 rounded-xl px-2 py-1 text-left transition hover:bg-white/5"
          aria-label="RaahAI Home"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-cyan-400 text-white shadow-glow">
            <Eye className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight text-white">RaahAI</span>
            <span className="block text-xs text-slate-400">
              {language === 'ur' ? 'بصارت کا AI ساتھی' : 'Vision Companion'}
            </span>
          </div>
        </button>

        <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-glow'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-800 px-3 py-2 text-sm font-semibold text-white transition hover:border-brand-400"
            aria-label={
              language === 'en' ? 'Switch language to Urdu' : 'Switch language to English'
            }
          >
            <Languages className="h-4 w-4 text-brand-400" aria-hidden="true" />
            <span>{language === 'en' ? 'EN / اردو' : 'اردو / EN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-pressed={highContrast}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              highContrast
                ? 'border-yellow-400 bg-yellow-400 text-black'
                : 'border-white/15 bg-navy-800 text-slate-200 hover:border-brand-400'
            }`}
            title="Toggle High Contrast Mode"
          >
            <Contrast className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Contrast</span>
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={largeText}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              largeText
                ? 'border-brand-400 bg-brand-600 text-white'
                : 'border-white/15 bg-navy-800 text-slate-200 hover:border-brand-400'
            }`}
            title="Toggle Large Text Mode"
          >
            <Type className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Text+</span>
          </button>

          <button
            type="button"
            onClick={onEmergencyStop}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              isSpeaking
                ? 'animate-pulse bg-red-600 text-white ring-2 ring-red-300'
                : 'border border-red-500/50 bg-red-950/70 text-red-200 hover:bg-red-600 hover:text-white'
            }`}
            aria-label="Emergency Stop Speaking (Shortcut: Escape)"
            title="Emergency Stop Speech (Press Escape anytime)"
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>{language === 'ur' ? 'آواز روکیں' : 'Stop Speech'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
