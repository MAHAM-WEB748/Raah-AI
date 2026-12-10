import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  VideoOff,
} from 'lucide-react';
import { createSampleImageFile, SAMPLE_SCENARIOS } from '../utils/sampleScenarios';

export default function CameraPanel({
  language,
  capturedFile,
  previewUrl,
  sampleBadge,
  onImageCaptured,
  onClearImage,
  onAnnounce,
  compact = false,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopStream();
  }, []);

  const startCamera = async (requestedFacing = facingMode) => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live camera API is unavailable in this browser context. You can upload an image or load a sample photo below.'
      );
      return;
    }

    stopStream();
    setStarting(true);
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: requestedFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      onAnnounce?.(
        language === 'ur'
          ? 'کیمرہ شروع ہو گیا ہے۔ تصویر لینے کے لیے کیپچر بٹن دبائیں۔'
          : 'Camera started. Press Capture Image when ready.'
      );
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Please allow camera access in browser settings or upload a photo.'
        );
      } else if (err?.name === 'NotReadableError' || (err?.message || '').toLowerCase().includes('in use')) {
        setCameraError(
          'Your webcam is currently in use by another browser tab or app (e.g., another RaahAI tab, Teams, Zoom, or Windows Camera). Close that tab/app and retry, or upload a photo below.'
        );
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError(
          'No camera device was detected on this system. Please upload a photo or use a sample demo image.'
        );
      } else {
        setCameraError(
          `Could not access camera (${err?.message || 'unknown error'}). Use Upload Photo or Sample Photo instead.`
        );
      }
    } finally {
      setStarting(false);
    }
  };

  const handleCapture = async () => {
    if (!videoRef.current || !cameraActive) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return;

    const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const url = URL.createObjectURL(file);
    stopStream();
    onImageCaptured(file, url, null);
    onAnnounce?.(
      language === 'ur'
        ? 'تصویر محفوظ ہو گئی ہے۔ اب تجزیہ کا بٹن منتخب کریں۔'
        : 'Image captured. Choose an analysis mode.'
    );
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      await startCamera(next);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    stopStream();
    const url = URL.createObjectURL(file);
    onImageCaptured(file, url, null);
    onAnnounce?.(
      language === 'ur' ? 'تصویر اپ لوڈ ہو گئی ہے۔' : 'Photo uploaded and ready for Gemini analysis.'
    );
    e.target.value = '';
  };

  const handleLoadSample = async (scenario) => {
    setCameraError('');
    stopStream();
    const file = await createSampleImageFile(scenario.id);
    const url = URL.createObjectURL(file);
    onImageCaptured(file, url, scenario);
    onAnnounce?.(
      language === 'ur'
        ? `نمونہ تصویر لوڈ ہو گئی ہے: ${scenario.titleUr}`
        : `Loaded sample photo: ${scenario.title}. Click an AI button to run real Gemini analysis.`
    );
  };

  return (
    <section
      aria-label="Camera and Image Input"
      className="surface-card rounded-3xl border border-white/10 bg-navy-900/80 p-5 shadow-xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            {language === 'ur' ? 'کیمرہ اور تصویر' : 'Camera & Image Capture'}
          </h2>
          <p className="muted-text text-sm text-slate-300">
            {language === 'ur'
              ? 'لائیو کیمرہ چلائیں، تصویر اپ لوڈ کریں، یا ڈیمو نمونہ منتخب کریں'
              : 'Use live camera, upload a photo, or load a sample scenario for Gemini analysis.'}
          </p>
        </div>

        {capturedFile && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {language === 'ur' ? 'تصویر تیار ہے' : 'Image Ready'}
          </span>
        )}
      </div>

      {/* Viewport */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-white/10 bg-navy-950 ${
          compact ? 'aspect-video max-h-72' : 'aspect-video min-h-[260px]'
        } flex items-center justify-center`}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
        />

        {!cameraActive && previewUrl && (
          <img
            src={previewUrl}
            alt={sampleBadge ? `Sample image: ${sampleBadge.title}` : 'Captured preview for RaahAI'}
            className="h-full w-full object-contain"
          />
        )}

        {!cameraActive && !previewUrl && (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 rounded-2xl bg-brand-500/15 p-4 text-brand-400">
              <Camera className="h-10 w-10" aria-hidden="true" />
            </div>
            <p className="text-base font-semibold text-white">
              {language === 'ur' ? 'کیمرہ بند ہے' : 'Camera Preview Ready'}
            </p>
            <p className="muted-text mt-1 max-w-md text-sm text-slate-400">
              {language === 'ur'
                ? 'شروع کرنے کے لیے "کیمرہ شروع کریں" دبائیں یا نیچے سے تصویر منتخب کریں۔'
                : 'Click "Start Camera" to capture surroundings, or upload a photo / sample below.'}
            </p>
          </div>
        )}

        {sampleBadge && (
          <div className="absolute left-3 top-3 rounded-lg border border-amber-400/40 bg-amber-950/90 px-3 py-1.5 text-xs font-semibold text-amber-200">
            Sample Test Image: {sampleBadge.title} (Sends live to Gemini on Analyze)
          </div>
        )}
      </div>

      {cameraError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-amber-400/40 bg-amber-950/60 px-4 py-3 text-sm text-amber-100"
        >
          {cameraError}
        </div>
      )}

      {/* Primary Camera Controls */}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {!cameraActive ? (
          <button
            type="button"
            onClick={() => startCamera()}
            disabled={starting}
            className="primary-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-base font-bold text-white transition hover:bg-brand-500 disabled:opacity-60"
          >
            <Camera className="h-5 w-5" aria-hidden="true" />
            <span>
              {starting
                ? 'Starting...'
                : language === 'ur'
                  ? 'کیمرہ شروع کریں'
                  : 'Start Camera'}
            </span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleCapture}
              className="primary-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-base font-bold text-white transition hover:bg-emerald-500"
            >
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span>{language === 'ur' ? 'تصویر کھینچیں' : 'Capture Image'}</span>
            </button>

            <button
              type="button"
              onClick={handleSwitchCamera}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-3 text-sm font-semibold text-white transition hover:border-brand-400"
              aria-label="Switch front or back camera"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Flip</span>
            </button>

            <button
              type="button"
              onClick={stopStream}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-600 hover:text-white"
            >
              <VideoOff className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'ur' ? 'کیمرہ بند' : 'Stop'}</span>
            </button>
          </>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileUpload}
          className="hidden"
          aria-label="Upload photo file"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-3 text-sm font-semibold text-white transition hover:border-brand-400"
        >
          <Upload className="h-4 w-4 text-brand-400" aria-hidden="true" />
          <span>{language === 'ur' ? 'تصویر اپ لوڈ' : 'Upload Photo'}</span>
        </button>

        {previewUrl && (
          <>
            <button
              type="button"
              onClick={() => startCamera()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-3 text-sm font-semibold text-white transition hover:border-brand-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'ur' ? 'دوبارہ کھینچیں' : 'Retake'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopStream();
                onClearImage();
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-navy-800 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-red-400 hover:text-red-300"
              aria-label="Clear image preview"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'ur' ? 'صاف کریں' : 'Clear'}</span>
            </button>
          </>
        )}
      </div>

      {/* Hackathon Quick Sample Scenarios */}
      <div className="mt-4 border-t border-white/10 pt-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-brand-400" aria-hidden="true" />
          <span>
            {language === 'ur'
              ? 'ڈیمو کے لیے نمونہ تصاویر (Gemini لائیو تجزیہ)'
              : 'Sample Scenarios for Testing (Loads real image for live Gemini analysis)'}
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {SAMPLE_SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleLoadSample(s)}
              className="rounded-xl border border-white/10 bg-navy-800/70 px-3 py-2.5 text-left text-xs transition hover:border-brand-400 hover:bg-navy-800"
            >
              <span className="block font-semibold text-white">
                {language === 'ur' ? s.titleUr : s.title}
              </span>
              <span className="muted-text mt-0.5 block text-[11px] text-slate-400">
                {s.description}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
