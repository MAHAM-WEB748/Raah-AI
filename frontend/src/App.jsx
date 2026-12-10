import React, { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import HandsFreePage from './pages/HandsFreePage';
import ParkinsonsPage from './pages/ParkinsonsPage';
import CameraPage from './pages/CameraPage';
import VoicePage from './pages/VoicePage';
import AboutPage from './pages/AboutPage';
import {
  clearHistory,
  getHealth,
  getPreferences,
  updatePreferences,
} from './services/api';
import { speakText, stopSpeaking } from './services/speech';

const DEFAULT_PREFS = {
  language: 'en',
  pakistani_context: true,
  auto_speak: true,
  speech_rate: 1.0,
  high_contrast: false,
  large_text: false,
  save_history: false,
};

export default function App() {
  const [currentPage, setCurrentPage] = useState('landing');
  const [preferences, setPreferences] = useState(DEFAULT_PREFS);
  const [healthStatus, setHealthStatus] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Shared captured image across Dashboard, Camera, and Voice Assistant
  const [capturedFile, setCapturedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [sampleBadge, setSampleBadge] = useState(null);

  useEffect(() => {
    getHealth()
      .then(setHealthStatus)
      .catch(() => setHealthStatus(null));

    getPreferences()
      .then((prefs) => setPreferences((prev) => ({ ...prev, ...prefs })))
      .catch(() => {
        // Use local defaults if backend is still starting
      });
  }, []);

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  // Global Escape key shortcut for immediate emergency speech stop + Alt+1..7 page shortcuts
  useEffect(() => {
    const pageMap = {
      '1': 'landing',
      '2': 'dashboard',
      '3': 'handsfree',
      '4': 'parkinsons',
      '5': 'camera',
      '6': 'voice',
      '7': 'about',
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleStopSpeaking();
      } else if (e.altKey && pageMap[e.key]) {
        e.preventDefault();
        setCurrentPage(pageMap[e.key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStopSpeaking]);

  const handleSpeak = useCallback(
    (text, onFinished, langOverride = null) => {
      if (!text) {
        onFinished?.();
        return;
      }
      speakText(text, {
        language: langOverride || preferences.language,
        rate: preferences.speech_rate,
        onStart: () => setIsSpeaking(true),
        onEnd: () => {
          setIsSpeaking(false);
          onFinished?.();
        },
        onError: () => {
          setIsSpeaking(false);
        },
      });
    },
    [preferences.language, preferences.speech_rate]
  );

  const handleUpdatePreferences = async (nextPrefs) => {
    setPreferences(nextPrefs);
    try {
      const saved = await updatePreferences(nextPrefs);
      setPreferences(saved);
    } catch {
      // Keep UI responsive even if backend is offline
    }
  };

  const handleChangeLanguage = (lang) => {
    handleStopSpeaking();
    handleUpdatePreferences({ ...preferences, language: lang });
  };

  const handleToggleLanguage = () => {
    handleChangeLanguage(preferences.language === 'en' ? 'ur' : 'en');
  };

  const handleImageCaptured = (file, url, sampleScenario = null) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setCapturedFile(file);
    setPreviewUrl(url);
    setSampleBadge(sampleScenario);
  };

  const handleClearImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setCapturedFile(null);
    setPreviewUrl('');
    setSampleBadge(null);
  };

  const handleClearHistory = async () => {
    try {
      const res = await clearHistory();
      return res.message || 'Session history cleared.';
    } catch {
      return 'Could not reach backend to clear saved history.';
    }
  };

  const containerClasses = [
    'min-h-screen bg-navy-950 text-softwhite transition-colors',
    preferences.high_contrast ? 'hc-mode' : '',
    preferences.large_text ? 'large-text-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      <Navbar
        currentPage={currentPage}
        onNavigate={(page) => {
          setCurrentPage(page);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        language={preferences.language}
        onToggleLanguage={handleToggleLanguage}
        highContrast={preferences.high_contrast}
        onToggleHighContrast={() =>
          handleUpdatePreferences({
            ...preferences,
            high_contrast: !preferences.high_contrast,
          })
        }
        largeText={preferences.large_text}
        onToggleLargeText={() =>
          handleUpdatePreferences({
            ...preferences,
            large_text: !preferences.large_text,
          })
        }
        isSpeaking={isSpeaking}
        onEmergencyStop={handleStopSpeaking}
      />

      <main id="main-content" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        {currentPage === 'landing' && (
          <LandingPage
            language={preferences.language}
            onStartExperience={() => setCurrentPage('dashboard')}
            onNavigate={setCurrentPage}
          />
        )}

        {currentPage === 'dashboard' && (
          <DashboardPage
            language={preferences.language}
            onChangeLanguage={handleChangeLanguage}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onClearHistory={handleClearHistory}
            healthStatus={healthStatus}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            sampleBadge={sampleBadge}
            onImageCaptured={handleImageCaptured}
            onClearImage={handleClearImage}
            onNavigate={setCurrentPage}
            isSpeaking={isSpeaking}
            onSpeak={handleSpeak}
            onStopSpeaking={handleStopSpeaking}
          />
        )}

        {currentPage === 'handsfree' && (
          <HandsFreePage
            language={preferences.language}
            onChangeLanguage={handleChangeLanguage}
            preferences={preferences}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            onImageCaptured={handleImageCaptured}
            onClearImage={handleClearImage}
            onNavigate={setCurrentPage}
            isSpeaking={isSpeaking}
            onSpeak={handleSpeak}
            onStopSpeaking={handleStopSpeaking}
          />
        )}

        {currentPage === 'parkinsons' && (
          <ParkinsonsPage
            language={preferences.language}
            onChangeLanguage={handleChangeLanguage}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            onImageCaptured={handleImageCaptured}
            onClearImage={handleClearImage}
            onNavigate={setCurrentPage}
            isSpeaking={isSpeaking}
            onSpeak={handleSpeak}
            onStopSpeaking={handleStopSpeaking}
          />
        )}

        {currentPage === 'camera' && (
          <CameraPage
            language={preferences.language}
            preferences={preferences}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            sampleBadge={sampleBadge}
            onImageCaptured={handleImageCaptured}
            onClearImage={handleClearImage}
            isSpeaking={isSpeaking}
            onSpeak={handleSpeak}
            onStopSpeaking={handleStopSpeaking}
          />
        )}

        {currentPage === 'voice' && (
          <VoicePage
            language={preferences.language}
            preferences={preferences}
            capturedFile={capturedFile}
            previewUrl={previewUrl}
            onNavigate={setCurrentPage}
            isSpeaking={isSpeaking}
            onSpeak={handleSpeak}
            onStopSpeaking={handleStopSpeaking}
          />
        )}

        {currentPage === 'about' && (
          <AboutPage language={preferences.language} onNavigate={setCurrentPage} />
        )}
      </main>
    </div>
  );
}
