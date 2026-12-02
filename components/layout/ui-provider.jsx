"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const THEME_KEY = "utang-theme";
const PRIVACY_KEY = "utang-privacy";
const SIDEBAR_KEY = "utang-sidebar-collapsed";
const ACCENT_KEY = "utang-accent";
const DENSITY_KEY = "utang-density";

export const ACCENT_THEMES = [
  { id: "mint", label: "Mint", swatch: "#5CD3A3" },
  { id: "ocean", label: "Ocean", swatch: "#38BDF8" },
  { id: "violet", label: "Violet", swatch: "#A78BFA" },
  { id: "amber", label: "Amber", swatch: "#F59E0B" },
  { id: "mono", label: "Mono", swatch: "#64748B" },
];

const VALID_ACCENTS = new Set(ACCENT_THEMES.map((a) => a.id));

const UIContext = createContext({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => {},
  cycleTheme: () => {},
  accent: "mint",
  setAccent: () => {},
  tableDensity: "comfortable",
  setTableDensity: () => {},
  toggleTableDensity: () => {},
  privacyMode: false,
  setPrivacyMode: () => {},
  togglePrivacy: () => {},
  sidebarCollapsed: false,
  setSidebarCollapsed: () => {},
  toggleSidebar: () => {},
  commandOpen: false,
  setCommandOpen: () => {},
});

function resolveThemeValue(theme) {
  if (theme === "dark" || theme === "light") return theme;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function applyThemeToDom(resolved) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark = resolved === "dark";
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", isDark ? "#0B1120" : "#F2F3F5");
  }
}

export function UIProvider({ children }) {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setThemeState] = useState("system");
  const [resolvedTheme, setResolvedTheme] = useState("light");
  const [accent, setAccentState] = useState("mint");
  const [tableDensity, setDensityState] = useState("comfortable");
  const [privacyMode, setPrivacyState] = useState(false);
  const [sidebarCollapsed, setSidebarState] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Hydrate persisted preferences on mount before attaching system theme listeners
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      const nextTheme = savedTheme === "light" || savedTheme === "dark" || savedTheme === "system" ? savedTheme : "system";
      const nextResolved = resolveThemeValue(nextTheme);
      setThemeState(nextTheme);
      setResolvedTheme(nextResolved);
      applyThemeToDom(nextResolved);

      const savedAccent = localStorage.getItem(ACCENT_KEY);
      const nextAccent = VALID_ACCENTS.has(savedAccent) ? savedAccent : "mint";
      setAccentState(nextAccent);
      document.documentElement.dataset.accent = nextAccent;

      const savedDensity = localStorage.getItem(DENSITY_KEY);
      const nextDensity = savedDensity === "compact" ? "compact" : "comfortable";
      setDensityState(nextDensity);
      document.documentElement.dataset.density = nextDensity;

      const savedPrivacy = localStorage.getItem(PRIVACY_KEY) === "true";
      setPrivacyState(savedPrivacy);
      document.documentElement.dataset.privacy = savedPrivacy ? "true" : "false";

      const savedSidebar = localStorage.getItem(SIDEBAR_KEY) === "true";
      setSidebarState(savedSidebar);
      document.documentElement.dataset.sidebarCollapsed = savedSidebar ? "true" : "false";
    } catch {
      // Ignore storage errors (private browsing)
    } finally {
      setHydrated(true);
    }
  }, []);

  // Keep DOM & resolvedTheme synced with `theme`, and watch OS scheme only when theme === "system"
  useEffect(() => {
    if (!hydrated) return;
    const resolved = resolveThemeValue(theme);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved);

    if (theme !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = mq.matches ? "dark" : "light";
      setResolvedTheme(next);
      applyThemeToDom(next);
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [hydrated, theme]);

  const setTheme = useCallback((next) => {
    const valid = next === "light" || next === "dark" || next === "system" ? next : "system";
    setThemeState(valid);
    const resolved = resolveThemeValue(valid);
    setResolvedTheme(resolved);
    applyThemeToDom(resolved);
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch {}
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const setAccent = useCallback((next) => {
    const valid = VALID_ACCENTS.has(next) ? next : "mint";
    setAccentState(valid);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.accent = valid;
    }
    try {
      localStorage.setItem(ACCENT_KEY, valid);
    } catch {}
  }, []);

  const setTableDensity = useCallback((next) => {
    const valid = next === "compact" ? "compact" : "comfortable";
    setDensityState(valid);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.density = valid;
    }
    try {
      localStorage.setItem(DENSITY_KEY, valid);
    } catch {}
  }, []);

  const toggleTableDensity = useCallback(() => {
    setTableDensity(tableDensity === "compact" ? "comfortable" : "compact");
  }, [tableDensity, setTableDensity]);

  const setPrivacyMode = useCallback((val) => {
    const next = Boolean(val);
    setPrivacyState(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.privacy = next ? "true" : "false";
    }
    try {
      localStorage.setItem(PRIVACY_KEY, String(next));
    } catch {}
  }, []);

  const togglePrivacy = useCallback(() => {
    setPrivacyMode(!privacyMode);
  }, [privacyMode, setPrivacyMode]);

  const setSidebarCollapsed = useCallback((val) => {
    const next = Boolean(val);
    setSidebarState(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.sidebarCollapsed = next ? "true" : "false";
    }
    try {
      localStorage.setItem(SIDEBAR_KEY, String(next));
    } catch {}
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(!sidebarCollapsed);
  }, [sidebarCollapsed, setSidebarCollapsed]);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      cycleTheme,
      accent,
      setAccent,
      tableDensity,
      setTableDensity,
      toggleTableDensity,
      privacyMode,
      setPrivacyMode,
      togglePrivacy,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar,
      commandOpen,
      setCommandOpen,
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      cycleTheme,
      accent,
      setAccent,
      tableDensity,
      setTableDensity,
      toggleTableDensity,
      privacyMode,
      setPrivacyMode,
      togglePrivacy,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar,
      commandOpen,
    ]
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  return useContext(UIContext);
}

/** Mask a formatted peso string when privacy mode is enabled. */
export function maskMoney(text, privacyMode, placeholder = "₱••••") {
  if (!privacyMode) return text;
  if (typeof text === "string" && text.includes("₱")) return placeholder;
  return text;
}
