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
  isSpeaking,
  getPlaybackState,
  pauseSpeaking,
  resumeSpeaking,
  getActiveLanguage,
  setActiveLanguage,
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
import { setPendingNoteLoad, setPendingTranslatorLoad } from "./services/appContextService";
import { createAltKeyupSuppressor, getAltDigit, matchesAltKey } from "./utils/keyboardShortcuts";

const VALID_PAGES: NavPage[] = [
  "home",
  "dashboard",
  "translator",
  "study",
  "planner",
  "games",
  "notice",
  "document",
  "voice",
  "about",
];

function decodeExtensionPayload(raw: string): { title?: string; text?: string; tableId?: string } | null {
  try {
    const json = decodeURIComponent(raw);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

const CVD_LABELS: Record<ColorVisionMode, string> = {
  standard: "Standard Palette",
  deuteranopia: "Red-Green Safe",
  tritanopia: "Blue-Yellow Safe",
  monochrome: "Monochrome Safe",
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<NavPage>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("page") as NavPage | null;
      const hash = window.location.hash || "";
      if (hash.startsWith("#bb-import=")) {
        const payload = decodeExtensionPayload(hash.slice("#bb-import=".length));
        if (payload?.text) {
          const cleanText = String(payload.text).slice(0, 25000);
          if (requested === "translator") {
            setPendingTranslatorLoad({
              text: cleanText,
              tableId: String(payload.tableId || "en-ueb-g1"),
            });
          } else {
            const title = String(payload.title || "Webpage Clip").slice(0, 120);
            setPendingNoteLoad({
              id: `ext-${Date.now()}`,
              title,
              filename: `${title.replace(/[^\w.-]+/g, "_") || "webpage_clip"}.txt`,
              content: cleanText,
              wordCount: cleanText.trim() ? cleanText.trim().split(/\s+/).length : 0,
            });
          }
        }
      }
      if (requested && VALID_PAGES.includes(requested)) {
        return requested;
      }
    } catch {
      // ignore URL parsing errors
    }
    return "home";
  });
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
      return Number.isFinite(s) && s >= 0.9 && s <= 1.5 ? s : 1.0;
    } catch {
      return 1.0;
    }
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(1.0);
  const [activeSpeechLang, setActiveSpeechLang] = useState<string>(() => getActiveLanguage());
  const [pageAnnouncement, setPageAnnouncement] = useState<string>("Loaded Home page");
  const hasHydratedPrefsRef = React.useRef<boolean>(false);

  // Clean up extension deep-link query/hash after initial load
  useEffect(() => {
    if (window.location.search.includes("page=") || window.location.hash.startsWith("#bb-import=")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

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
    const onLangChange = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom?.detail) setActiveSpeechLang(custom.detail);
    };
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    window.addEventListener("braillebridge-cvd-change", onCvdChange);
    window.addEventListener("braillebridge-open-auth", onOpenAuth);
    window.addEventListener("braillebridge-language-change", onLangChange);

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
          if (typeof prefs.fontScale === "number" && prefs.fontScale >= 0.9 && prefs.fontScale <= 1.5) {
            setFontSizeScale(prefs.fontScale);
          }
          if (typeof prefs.speechSpeed === "number") setSpeechSpeed(prefs.speechSpeed);
          if (prefs.preferredLanguage) {
            setActiveLanguage(prefs.preferredLanguage);
            setActiveSpeechLang(prefs.preferredLanguage);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        hasHydratedPrefsRef.current = true;
      });

    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
      window.removeEventListener("braillebridge-cvd-change", onCvdChange);
      window.removeEventListener("braillebridge-open-auth", onOpenAuth);
      window.removeEventListener("braillebridge-language-change", onLangChange);
    };
  }, []);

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

    if (!hasHydratedPrefsRef.current) return;

    saveUserPreferencesToCloud({
      isHighContrast,
      colorVisionMode,
      fontScale: fontSizeScale,
      speechSpeed,
      preferredLanguage: activeSpeechLang,
    }).catch(() => {});
  }, [isHighContrast, colorVisionMode, fontSizeScale, speechSpeed, activeSpeechLang]);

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

  const navigateRef = React.useRef(handleNavigate);
  navigateRef.current = handleNavigate;

  // Keyboard shortcut listener for universal navigation & speech silence (capture phase for reliability)
  useEffect(() => {
    const altSuppressor = createAltKeyupSuppressor();
    const digitPages: Record<number, NavPage> = {
      1: "home",
      2: "translator",
      3: "study",
      4: "planner",
      5: "games",
      6: "notice",
      7: "about",
      8: "voice",
      9: "dashboard",
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopSpeaking();
        return;
      }

      if ((e.code === "Space" || e.key === " ") && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        const active = document.activeElement as HTMLElement | null;
        const tag = active?.tagName || "";
        const role = active?.getAttribute("role") || "";
        const isInteractiveControl =
          ["INPUT", "TEXTAREA", "SELECT", "OPTION", "BUTTON", "A"].includes(tag) ||
          Boolean(active?.isContentEditable) ||
          Boolean(active?.closest?.("input, textarea, select, button, a, [role='button'], [role='tab'], [role='menuitem'], [data-perkins-active='true']")) ||
          ["button", "tab", "menuitem", "switch", "checkbox", "radio"].includes(role);
        const perkinsActive = Boolean(document.querySelector('[data-perkins-active="true"]'));
        const modalOpen = Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));

        if (!isInteractiveControl && !perkinsActive && !modalOpen) {
          e.preventDefault();
          const state = getPlaybackState();
          if (state === "speaking") {
            pauseSpeaking();
          } else if (state === "paused") {
            resumeSpeaking();
          } else {
            window.dispatchEvent(new CustomEvent("braillebridge-space-read"));
          }
        }
        return;
      }

      const digit = getAltDigit(e);
      if (digit && digitPages[digit]) {
        e.preventDefault();
        e.stopPropagation();
        altSuppressor.markHandled();
        navigateRef.current(digitPages[digit]);
        return;
      }

      if (matchesAltKey(e, "d")) {
        e.preventDefault();
        e.stopPropagation();
        altSuppressor.markHandled();
        navigateRef.current("dashboard");
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", altSuppressor.handleKeyUp, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", altSuppressor.handleKeyUp, true);
    };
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
      />

      {/* Main Content Pages (bottom padding prevents floating Voice Agent pill overlap) */}
      <div className="flex-1 pb-24">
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
      </div>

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
