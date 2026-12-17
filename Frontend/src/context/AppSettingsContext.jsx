import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  APP_SETTINGS_CHANGED_EVENT,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatDateTime,
  getAppSettings,
  saveAppSettings,
  SESSION_USER_CHANGED_EVENT,
} from "../data/appSettings";
import { translate } from "../data/translations";

const AppSettingsContext = createContext(null);
const THEME_STORAGE_KEY = "contia:theme";

function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch (error) {
    console.error("Não foi possível carregar o tema salvo:", error);
    return "light";
  }
}

export function AppSettingsProvider({ children }) {
  const [settings, setSettings] = useState(getAppSettings);
  const [theme, setTheme] = useState(getSavedTheme);

  useEffect(() => {
    const refresh = () => setSettings(getAppSettings());
    window.addEventListener(APP_SETTINGS_CHANGED_EVENT, refresh);
    window.addEventListener(SESSION_USER_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(APP_SETTINGS_CHANGED_EVENT, refresh);
      window.removeEventListener(SESSION_USER_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#181818" : "#183c32",
    );
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
      console.error("Não foi possível salvar o tema:", error);
    }
  }, [theme]);

  useEffect(() => {
    const syncTheme = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        setTheme(event.newValue === "dark" ? "dark" : "light");
      }
    };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => currentTheme === "dark" ? "light" : "dark");
  }, []);

  const saveSettings = useCallback((nextSettings) => {
    const saved = saveAppSettings(nextSettings);
    setSettings(saved);
    return saved;
  }, []);

  const t = useCallback((text, values) => translate(text, settings.language, values), [settings.language]);
  const formatMoney = useCallback((value) => formatCurrency(value, settings), [settings]);
  const formatCompactMoney = useCallback((value) => formatCompactCurrency(value, settings), [settings]);
  const formatLocalizedDate = useCallback((value, options) => formatDate(value, options, settings), [settings]);
  const formatLocalizedDateTime = useCallback((value, options) => formatDateTime(value, options, settings), [settings]);

  const value = useMemo(() => ({
    ...settings,
    theme,
    toggleTheme,
    t,
    formatCurrency: formatMoney,
    formatCompactCurrency: formatCompactMoney,
    formatDate: formatLocalizedDate,
    formatDateTime: formatLocalizedDateTime,
    saveSettings,
  }), [settings, theme, toggleTheme, t, formatMoney, formatCompactMoney, formatLocalizedDate, formatLocalizedDateTime, saveSettings]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export const useAppSettings = () => {
  const settings = useContext(AppSettingsContext);
  if (!settings) throw new Error("useAppSettings deve ser usado dentro de AppSettingsProvider.");
  return settings;
};
