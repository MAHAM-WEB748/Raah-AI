import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Camera,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  RotateCw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import {
  analyzeMedicine,
  askVoiceAssistant,
  convertCurrency,
  transcribeVoiceAudio,
} from '../services/api';
import { parseVoiceCommand } from '../utils/voiceCommands';
import {
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  startGeminiAudioRecorder,
  startSpeechRecognition,
} from '../services/speech';

export default function VoicePage({
  language,
  preferences,
  capturedFile,
  previewUrl,
  onNavigate,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        language === 'ur'
          ? 'السلام علیکم! میں راہ اے آئی ہوں۔ آپ تصویر کے بارے میں یا اپنے اردگرد کے ماحول سے متعلق کوئی بھی سوال بول کر یا لکھ کر پوچھ سکتے ہیں۔'
          : 'Assalam-o-Alaikum! I am RaahAI. Tap the microphone or type a question about your captured photo or surroundings.',
      safetyNotice:
        'Assistive AI tool — always use your white cane or mobility aid near roads and stairs.',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [useGeminiMic, setUseGeminiMic] = useState(!isSpeechRecognitionSupported());
  const recognitionRef = useRef(null);
  const recorderRef = useRef(null);
  const speechSupported = isSpeechRecognitionSupported() || isAudioRecordingSupported();

  const quickPrompts =
    language === 'ur'
      ? [
          'میرے سامنے کیا ہے؟',
          'پانی کی بوتل کہاں ہے؟',
          'کیا سامنے کوئی سیڑھی یا رکاوٹ ہے؟',
          'تصویر میں لکھی تحریر پڑھیں',
        ]
      : [
          'What is in front of me?',
          'Where is the water bottle?',
          'Is there any obstacle or staircase?',
          'What objects are on this table?',
        ];

  const sendQuestion = async (questionText) => {
    const q = (questionText || '').trim();
    if (!q || loading) return;

    setVoiceError('');
    setInputText('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };

    const recentHistory = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'RaahAI'}: ${m.text}`)
      .join('\n');

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const parsed = parseVoiceCommand(q);
      let assistantMsg;

      if (parsed.action === 'convert_currency') {
        const data = await convertCurrency({ query: q, language });
        assistantMsg = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `${data.summary} (Rate updated: ${data.last_updated})`,
          spokenText: data.spoken_text,
          modelUsed: 'Live ExchangeRate API',
        };
      } else if (parsed.action === 'medicine_info') {
        const data = await analyzeMedicine({
          imageFile: capturedFile,
          query: q,
          language,
          pakistaniContext: preferences.pakistani_context,
        });
        assistantMsg = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `${data.medicine_name}\n\nPackaging Read: ${data.package_text_read}\nGeneral Info: ${data.general_purpose}\n\n${data.medical_disclaimer}`,
          spokenText: data.spoken_text,
          safetyNotice: data.medical_disclaimer,
          modelUsed: data.model_used,
        };
      } else {
        const data = await askVoiceAssistant({
          question: q,
          imageFile: capturedFile,
          language,
          pakistaniContext: preferences.pakistani_context,
          historyContext: recentHistory,
        });
        assistantMsg = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer,
          spokenText: data.spoken_text,
          safetyNotice: data.safety_notice,
          modelUsed: data.model_used,
        };
      }

      setMessages((prev) => [...prev, assistantMsg]);

      if (preferences.auto_speak && assistantMsg.spokenText) {
        onSpeak(assistantMsg.spokenText);
      }
    } catch (err) {
      const errMsg = err?.message || 'Could not reach RaahAI voice assistant.';
      setVoiceError(errMsg);
      if (preferences.auto_speak) {
        onSpeak(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const startGeminiMic = async () => {
    const handle = await startGeminiAudioRecorder({
      onStarted: () => setListening(true),
      onAudioReady: async (audioBlob) => {
        recorderRef.current = null;
        setListening(false);
        setLoading(true);
        try {
          const res = await transcribeVoiceAudio({ audioBlob, language });
          setLoading(false);
          if (!res.transcript) {
            setVoiceError('No clear speech detected. Please speak again or type below.');
            return;
          }
          sendQuestion(res.transcript);
        } catch (err) {
          setLoading(false);
          setVoiceError(err?.message || 'Could not transcribe voice audio.');
        }
      },
      onError: (errMsg) => {
        recorderRef.current = null;
        setListening(false);
        setVoiceError(errMsg);
      },
    });
    recorderRef.current = handle;
  };

  const handleToggleListening = () => {
    setVoiceError('');
    if (listening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (recorderRef.current) {
        recorderRef.current.stop();
        recorderRef.current = null;
      }
      setListening(false);
      return;
    }

    onStopSpeaking();
    if (useGeminiMic || !isSpeechRecognitionSupported()) {
      startGeminiMic();
      return;
    }

    setListening(true);
    recognitionRef.current = startSpeechRecognition({
      language,
      onResult: (transcript) => {
        recognitionRef.current = null;
        setListening(false);
        sendQuestion(transcript);
      },
      onError: (errMsg, code) => {
        recognitionRef.current = null;
        setListening(false);
        if (code === 'network' && isAudioRecordingSupported()) {
          setUseGeminiMic(true);
          startGeminiMic();
          return;
        }
        setVoiceError(errMsg);
      },
      onEnd: () => {
        recognitionRef.current = null;
        setListening(false);
      },
    });
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  const handleClearChat = () => {
    onStopSpeaking();
    setMessages((prev) => prev.slice(0, 1));
    setVoiceError('');
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">
            {language === 'ur' ? 'وائس اسسٹنٹ — راہ اے آئی سے بات کریں' : 'Voice Assistant — Talk to RaahAI'}
          </h1>
          <p className="muted-text mt-1 text-sm text-slate-300">
            {language === 'ur'
              ? 'بول کر یا لکھ کر تصویر اور ماحول کے بارے میں سوالات پوچھیں'
              : 'Ask spoken or typed follow-up questions about your captured image in English or Urdu.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastAssistantMsg && (
            <button
              type="button"
              onClick={() => onSpeak(lastAssistantMsg.spokenText || lastAssistantMsg.text)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-navy-800 px-4 py-2 text-sm font-semibold text-white transition hover:border-brand-400"
            >
              <RotateCw className="h-4 w-4 text-brand-400" aria-hidden="true" />
              <span>{language === 'ur' ? 'آخری جواب دہرائیں' : 'Repeat Last'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStopSpeaking}
            className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              isSpeaking
                ? 'bg-red-600 text-white'
                : 'border border-white/15 bg-navy-800 text-slate-300 hover:bg-red-700 hover:text-white'
            }`}
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>{language === 'ur' ? 'آواز روکیں' : 'Stop Speaking'}</span>
          </button>

          <button
            type="button"
            onClick={handleClearChat}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-navy-800 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:border-red-400 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{language === 'ur' ? 'گفتگو صاف کریں' : 'Clear Chat'}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Microphone & Attached Visual Context */}
        <div className="space-y-5 lg:col-span-4">
          <section className="surface-card flex flex-col items-center rounded-3xl border border-white/10 bg-navy-900/80 p-6 text-center">
            <div className="relative my-4 flex items-center justify-center">
              {listening && (
                <span className="listening-ring absolute h-28 w-28 rounded-full bg-brand-500/40" />
              )}
              <button
                type="button"
                onClick={handleToggleListening}
                disabled={loading || !speechSupported}
                aria-label={listening ? 'Stop listening' : 'Start speaking question'}
                className={`relative flex h-24 w-24 items-center justify-center rounded-full shadow-2xl transition ${
                  listening
                    ? 'bg-red-600 text-white ring-4 ring-red-300/60'
                    : 'primary-btn bg-gradient-to-br from-brand-500 to-cyan-500 text-white hover:scale-105'
                } disabled:opacity-50`}
              >
                {listening ? (
                  <MicOff className="h-10 w-10" aria-hidden="true" />
                ) : (
                  <Mic className="h-10 w-10" aria-hidden="true" />
                )}
              </button>
            </div>

            <h2 className="text-lg font-bold text-white">
              {listening
                ? language === 'ur'
                  ? 'سن رہا ہوں... اب بولیں'
                  : 'Listening... Speak now'
                : language === 'ur'
                  ? 'بولنے کے لیے مائیک دبائیں'
                  : 'Tap Microphone to Speak'}
            </h2>

            <p className="muted-text mt-1 text-xs text-slate-400">
              {speechSupported
                ? language === 'ur'
                  ? 'اردو اور انگریزی آواز کی شناخت فعال ہے'
                  : `Voice recognition active (${language === 'ur' ? 'Urdu ur-PK' : 'English en-US'})`
                : 'Speech recognition is unavailable in this browser — use the text box instead.'}
            </p>

            {isSpeaking && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-1.5 text-xs font-bold text-emerald-300">
                <Volume2 className="h-4 w-4 animate-pulse" aria-hidden="true" />
                <span>{language === 'ur' ? 'راہ اے آئی بول رہا ہے...' : 'RaahAI is speaking...'}</span>
              </div>
            )}
          </section>

          {/* Attached Image Context */}
          <section className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <ImageIcon className="h-4 w-4 text-brand-400" aria-hidden="true" />
                <span>{language === 'ur' ? 'منسلک تصویر' : 'Visual Context'}</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('camera')}
                className="flex items-center gap-1 text-xs font-semibold text-brand-400 hover:underline"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{previewUrl ? 'Change Photo' : 'Capture Photo'}</span>
              </button>
            </div>

            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Current visual context attached to Voice Assistant"
                className="aspect-video w-full rounded-2xl border border-white/10 bg-navy-950 object-contain"
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 bg-navy-950/60 p-4 text-center text-xs text-slate-400">
                No photo attached yet. Capture or load a sample photo in Camera or Dashboard so RaahAI can answer visual follow-ups.
              </div>
            )}
          </section>
        </div>

        {/* Right: Conversation Thread & Text Input Fallback */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-navy-900/80 p-5 lg:col-span-8">
          <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <Bot className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white'
                      : 'border border-white/10 bg-navy-950/90 text-slate-100'
                  }`}
                >
                  <p
                    dir={language === 'ur' ? 'rtl' : 'ltr'}
                    className="whitespace-pre-line text-base leading-relaxed"
                  >
                    {msg.text}
                  </p>

                  {msg.role === 'assistant' && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <button
                        type="button"
                        onClick={() => onSpeak(msg.spokenText || msg.text)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-300 hover:text-brand-200"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{language === 'ur' ? 'سنیں' : 'Listen'}</span>
                      </button>

                      {msg.modelUsed && (
                        <span className="text-[11px] text-slate-400">Gemini ({msg.modelUsed})</span>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-700 text-slate-200">
                    <User className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 text-sm text-brand-300">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>RaahAI is thinking...</span>
              </div>
            )}
          </div>

          {voiceError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-950/60 px-4 py-3 text-xs text-amber-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>{voiceError}</span>
            </div>
          )}

          {/* Quick Prompt Chips & Text Fallback */}
          <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  disabled={loading}
                  className="rounded-full border border-white/15 bg-navy-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-brand-400 hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(inputText);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  language === 'ur'
                    ? 'یہاں اپنا سوال لکھیں...'
                    : 'Type a question for RaahAI (keyboard fallback)...'
                }
                aria-label="Ask RaahAI a question"
                className="min-h-[50px] flex-1 rounded-2xl border border-white/15 bg-navy-950 px-4 py-3 text-sm text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={loading || !inputText.trim()}
                className="primary-btn flex min-h-[50px] items-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-500 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{language === 'ur' ? 'پوچھیں' : 'Ask'}</span>
              </button>
            </form>

            <p className="flex items-center gap-2 text-[11px] text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>
                RaahAI never stores camera photos permanently. Press Escape anytime to stop speech.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
