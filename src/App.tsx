import React, { useState, useEffect } from "react";
import { MotionConfig } from "motion/react";
import { Header, NavPage } from "./components/Header";
import { HomeView } from "./views/HomeView";
import { DashboardView } from "./views/DashboardView";
import { TranslatorView } from "./views/TranslatorView";
import { StudyCompanionView } from "./views/StudyCompanionView";
import { PlannerView } from "./views/PlannerView";
import { BrailleGamesView } from "./views/BrailleGamesView";
import { NoticeAssistantView } from "./views/NoticeAssistantView";
import { VoiceAssistantView } from "./views/VoiceAssistantView";
import { AccessibilityAboutView } from "./views/AccessibilityAboutView";
import { VoiceAgentBar } from "./components/VoiceAgentBar";
import { AccessibilityBar } from "./components/AccessibilityBar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Footer } from "./components/Footer";
import {
  stopSpeaking,
  getActiveLanguage,
  setActiveLanguage,
  setScreenReaderCompatibilityMode,
} from "./services/speechService";
import {
  fetchUserPreferencesFromCloud,
  saveUserPreferencesToCloud,
  ColorVisionMode,
} from "./services/supabaseService";
import {
  AuthUser,
  AUTH_CHANGE_EVENT,
  getStoredUser,
  restoreOneTimeSession,
} from "./services/authService";
import { AuthModal, AuthModalMode } from "./components/AuthModal";

const CVD_LABELS: Record<ColorVisionMode, string> = {
  standard: "Standard Palette",
  deuteranopia: "Red-Green Safe",
  tritanopia: "Blue-Yellow Safe",
  monochrome: "Monochrome Safe",
};

export default function App() {
  // Voice is the primary entry point; users can still navigate to every other workspace.
  const [currentPage, setCurrentPage] = useState<NavPage>("voice");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getStoredUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const [isHighContrast, setIsHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem("braillebridge_high_contrast") === "true";
    } catch {
      return false;
    }
  });
  const [colorVisionMode, setColorVisionMode] = useState<ColorVisionMode>(() => {
    try {
      const saved = localStorage.getItem("braillebridge_cvd_mode") as ColorVisionMode | null;
      return saved && ["standard", "deuteranopia", "tritanopia", "monochrome"].includes(saved)
        ? saved
        : "standard";
    } catch {
      return "standard";
    }
  });
  const [fontSizeScale, setFontSizeScale] = useState<number>(() => {
    try {
      const s = parseFloat(localStorage.getItem("braillebridge_font_scale") || "1");
      return Number.isFinite(s) && s >= 0.9 && s <= 3 ? s : 1.0;
    } catch {
      return 1.0;
    }
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(1.0);
  const [screenReaderMode, setScreenReaderMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("braillebridge_screen_reader_mode") === "true";
    } catch {
      return false;
    }
  });
  const [pageAnnouncement, setPageAnnouncement] = useState<string>("Loaded Home page");

  // Restore persisted user preferences & one-time session on boot
  useEffect(() => {
    restoreOneTimeSession()
      .then((user) => setCurrentUser(user))
      .catch(() => {});

    const onAuthChange = (e: Event) => {
      const custom = e as CustomEvent<AuthUser | null>;
      setCurrentUser(custom?.detail ?? getStoredUser());
    };
    const onCvdChange = (e: Event) => {
      const custom = e as CustomEvent<ColorVisionMode>;
      if (custom?.detail) setColorVisionMode(custom.detail);
    };
    const onOpenAuth = (e: Event) => {
      const custom = e as CustomEvent<{ mode?: AuthModalMode }>;
      if (custom?.detail?.mode) setAuthModalMode(custom.detail.mode);
      setIsAuthModalOpen(true);
    };
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    window.addEventListener("braillebridge-cvd-change", onCvdChange);
    window.addEventListener("braillebridge-open-auth", onOpenAuth);

    fetchUserPreferencesFromCloud()
      .then((prefs) => {
        if (prefs) {
          if (typeof prefs.isHighContrast === "boolean") setIsHighContrast(prefs.isHighContrast);
          if (
            prefs.colorVisionMode &&
            ["standard", "deuteranopia", "tritanopia", "monochrome"].includes(prefs.colorVisionMode)
          ) {
            setColorVisionMode(prefs.colorVisionMode);
          }
          if (typeof prefs.fontScale === "number" && prefs.fontScale >= 0.9 && prefs.fontScale <= 3) {
            setFontSizeScale(prefs.fontScale);
          }
          if (typeof prefs.speechSpeed === "number") setSpeechSpeed(prefs.speechSpeed);
          if (prefs.preferredLanguage) setActiveLanguage(prefs.preferredLanguage);
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
      window.removeEventListener("braillebridge-cvd-change", onCvdChange);
      window.removeEventListener("braillebridge-open-auth", onOpenAuth);
    };
  }, []);

  useEffect(() => {
    setScreenReaderCompatibilityMode(screenReaderMode);
    try {
      localStorage.setItem("braillebridge_screen_reader_mode", String(screenReaderMode));
    } catch {
      // Storage may be unavailable; the setting still applies for this session.
    }
  }, [screenReaderMode]);

  // Sync High Contrast, Color Vision Deficiency Mode & Font Scaling onto root <html>
  useEffect(() => {
    const htmlEl = document.documentElement;
    if (isHighContrast) {
      htmlEl.classList.add("high-contrast");
    } else {
      htmlEl.classList.remove("high-contrast");
    }
    htmlEl.setAttribute("data-cvd", colorVisionMode);
    htmlEl.style.fontSize = `${fontSizeScale * 16}px`;

    try {
      localStorage.setItem("braillebridge_high_contrast", String(isHighContrast));
      localStorage.setItem("braillebridge_cvd_mode", colorVisionMode);
      localStorage.setItem("braillebridge_font_scale", String(fontSizeScale));
    } catch {
      // ignore
    }

    saveUserPreferencesToCloud({
      isHighContrast,
      colorVisionMode,
      fontScale: fontSizeScale,
      speechSpeed,
      preferredLanguage: getActiveLanguage(),
    }).catch(() => {});
  }, [isHighContrast, colorVisionMode, fontSizeScale, speechSpeed]);

  const handleNavigate = (page: NavPage) => {
    stopSpeaking();
    setCurrentPage(page);
    const titles: Record<NavPage, string> = {
      home: "Home page",
      dashboard: "User Progress and Saved Vault Dashboard",
      translator: "Braille Translator studio",
      study: "AI Study Companion tutor",
      planner: "Study Planner & Calendar sync",
      games: "Braille Learning Games and Academy",
      notice: "College Notice and Form Assistant",
      document: "Study Companion workspace",
      voice: "Voice Assistant workspace",
      about: "Accessibility and About notes",
    };
    setPageAnnouncement(`Navigated to ${titles[page]}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };


  // After client-side navigation, move focus to the new page heading.
  // This provides context without relying only on a live-region announcement.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const main = document.getElementById("main-content");
      const heading = main?.querySelector<HTMLElement>("h1");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      } else {
        main?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentPage]);

  // Do not globally capture Space or browser-reserved Alt+number shortcuts.
  // Native controls, screen readers, and Perkins input retain their keyboard behavior.
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") stopSpeaking();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <div
      className={`min-h-screen transition-colors duration-150 flex flex-col ${
        isHighContrast ? "high-contrast bg-[#0a0d0c] text-[#f9fbf9]" : "bg-[#F7F5EF] text-[#202522]"
      }`}
      style={{ fontSize: `${fontSizeScale * 16}px` }}
    >
      {/* Screen reader polite announcement live region */}
      <div className="sr-only" role="status" aria-live="polite">
        {pageAnnouncement}
      </div>

      {/* Top Bar Header */}
      <Header
        currentPage={currentPage}
        onNavigate={handleNavigate}
        isHighContrast={isHighContrast}
        onToggleContrast={() => setIsHighContrast(!isHighContrast)}
        currentUser={currentUser}
        onOpenAuth={(mode = "login") => {
          setAuthModalMode(mode);
          setIsAuthModalOpen(true);
        }}
      />

      {/* Persistent Low-Vision & Page Orientation Accessibility Bar */}
      <AccessibilityBar
        currentPage={currentPage}
        fontSizeScale={fontSizeScale}
        onFontScaleChange={setFontSizeScale}
        isHighContrast={isHighContrast}
        onToggleContrast={() => setIsHighContrast(!isHighContrast)}
        colorVisionMode={colorVisionMode}
        onColorVisionModeChange={setColorVisionMode}
        screenReaderMode={screenReaderMode}
        onScreenReaderModeChange={setScreenReaderMode}
      />

      {/* Main Content Pages (bottom padding prevents floating Voice Agent pill overlap) */}
      <main id="main-content" tabIndex={-1} className="flex-1 pb-24 min-w-0 focus:outline-none">
        <ErrorBoundary
          key={currentPage}
          sectionName={currentPage}
          onResetToHome={() => handleNavigate("home")}
        >
        {currentPage === "home" && (
          <HomeView
            onNavigateToDashboard={() => handleNavigate("dashboard")}
            onNavigateToVoice={() => handleNavigate("voice")}
            onNavigateToTranslator={() => handleNavigate("translator")}
            onNavigateToStudy={() => handleNavigate("study")}
            onNavigateToPlanner={() => handleNavigate("planner")}
            onNavigateToGames={() => handleNavigate("games")}
            onNavigateToNotice={() => handleNavigate("notice")}
          />
        )}
        {currentPage === "dashboard" && (
          <DashboardView
            onNavigate={handleNavigate}
            fontSizeScale={fontSizeScale}
            isHighContrast={isHighContrast}
            speechSpeed={speechSpeed}
            currentUser={currentUser}
            onUserChange={setCurrentUser}
          />
        )}
        {currentPage === "translator" && <TranslatorView />}
        {(currentPage === "study" || currentPage === "document") && <StudyCompanionView />}
        {currentPage === "planner" && <PlannerView />}
        {currentPage === "games" && <BrailleGamesView />}
        {currentPage === "notice" && <NoticeAssistantView />}
        {currentPage === "voice" && (
          <VoiceAssistantView
            onNavigate={handleNavigate}
            speechSpeed={speechSpeed}
            onSpeechSpeedChange={setSpeechSpeed}
            isHighContrast={isHighContrast}
            onToggleContrast={() => setIsHighContrast(!isHighContrast)}
            fontSizeScale={fontSizeScale}
            onFontSizeScaleChange={setFontSizeScale}
            onColorVisionModeChange={setColorVisionMode}
          />
        )}
        {currentPage === "about" && (
          <AccessibilityAboutView
            fontSizeScale={fontSizeScale}
            onScaleChange={setFontSizeScale}
            isHighContrast={isHighContrast}
            onToggleContrast={() => setIsHighContrast(!isHighContrast)}
            colorVisionMode={colorVisionMode}
            onColorVisionModeChange={setColorVisionMode}
          />
        )}
        </ErrorBoundary>
      </main>

      {/* Persistent Voice Agent Overlay */}
      <VoiceAgentBar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        speechSpeed={speechSpeed}
        onSpeechSpeedChange={setSpeechSpeed}
        isHighContrast={isHighContrast}
        onToggleContrast={() => setIsHighContrast(!isHighContrast)}
        fontSizeScale={fontSizeScale}
        onFontSizeScaleChange={setFontSizeScale}
        onColorVisionModeChange={setColorVisionMode}
      />

      {/* Universal Student Sign In / Account Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(user) => setCurrentUser(user)}
      />

      {/* Standard Multi-Column Accessible Footer */}
      <Footer
        onNavigate={handleNavigate}
        onOpenAgent={() => handleNavigate("voice")}
        colorVisionLabel={CVD_LABELS[colorVisionMode]}
      />
    </div>
    </MotionConfig>
  );
}
