import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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

export function AppSettingsProvider({ children }) {
  const [settings, setSettings] = useState(getAppSettings);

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
    t,
    formatCurrency: formatMoney,
    formatCompactCurrency: formatCompactMoney,
    formatDate: formatLocalizedDate,
    formatDateTime: formatLocalizedDateTime,
    saveSettings,
  }), [settings, t, formatMoney, formatCompactMoney, formatLocalizedDate, formatLocalizedDateTime, saveSettings]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export const useAppSettings = () => {
  const settings = useContext(AppSettingsContext);
  if (!settings) throw new Error("useAppSettings deve ser usado dentro de AppSettingsProvider.");
  return settings;
};
