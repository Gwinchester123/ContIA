import { getSessionUser, SESSION_USER_CHANGED_EVENT } from "./financeStorage.js";

export const APP_SETTINGS_CHANGED_EVENT = "contia-app-settings-changed";
export { SESSION_USER_CHANGED_EVENT };
export const DEFAULT_APP_SETTINGS = { language: "pt-BR", currency: "BRL" };

export const LANGUAGES = [
  { code: "pt-BR", locale: "pt-BR", label: "🇧🇷 Português (Brasil) — PT-BR" },
  { code: "en", locale: "en-US", label: "🇺🇸 English — EN" },
  { code: "es", locale: "es-ES", label: "🇪🇸 Español — ES" },
];

export const CURRENCIES = [
  { code: "BRL", symbol: "R$", flag: "🇧🇷", name: "Real brasileiro" },
  { code: "USD", symbol: "US$", flag: "🇺🇸", name: "Dólar americano" },
  { code: "EUR", symbol: "€", flag: "🇪🇺", name: "Euro" },
  { code: "GBP", symbol: "£", flag: "🇬🇧", name: "Libra esterlina" },
  { code: "ARS", symbol: "ARS", flag: "🇦🇷", name: "Peso argentino" },
  { code: "CLP", symbol: "CLP", flag: "🇨🇱", name: "Peso chileno" },
  { code: "COP", symbol: "COP", flag: "🇨🇴", name: "Peso colombiano" },
  { code: "MXN", symbol: "MX$", flag: "🇲🇽", name: "Peso mexicano" },
  { code: "PYG", symbol: "₲", flag: "🇵🇾", name: "Guarani paraguaio" },
  { code: "UYU", symbol: "$U", flag: "🇺🇾", name: "Peso uruguaio" },
];

const STORAGE_PREFIX = "contia:app-settings:";
const LANGUAGE_CODES = new Set(LANGUAGES.map(({ code }) => code));
const CURRENCY_CODES = new Set(CURRENCIES.map(({ code }) => code));

const normalizeSettings = (settings = {}) => ({
  language: LANGUAGE_CODES.has(settings.language) ? settings.language : DEFAULT_APP_SETTINGS.language,
  currency: CURRENCY_CODES.has(settings.currency) ? settings.currency : DEFAULT_APP_SETTINGS.currency,
});

export const getAppSettings = (userId = getSessionUser()) => {
  if (!userId) return { ...DEFAULT_APP_SETTINGS };
  try {
    const stored = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    return stored ? normalizeSettings(JSON.parse(stored)) : { ...DEFAULT_APP_SETTINGS };
  } catch (error) {
    console.error("Não foi possível carregar as configurações do usuário:", error);
    return { ...DEFAULT_APP_SETTINGS };
  }
};

export const saveAppSettings = (settings, userId = getSessionUser()) => {
  if (!userId) throw new Error("Entre novamente para salvar suas configurações.");
  const normalized = normalizeSettings(settings);
  localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(normalized));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(APP_SETTINGS_CHANGED_EVENT));
  return normalized;
};

export const getLocale = (language = getAppSettings().language) =>
  LANGUAGES.find((item) => item.code === language)?.locale || LANGUAGES[0].locale;

export const formatCurrency = (value, settings = getAppSettings()) =>
  new Intl.NumberFormat(getLocale(settings.language), {
    style: "currency",
    currency: settings.currency,
  }).format(Number(value));

export const formatCompactCurrency = (value, settings = getAppSettings()) => {
  const currencyDigits = new Intl.NumberFormat(getLocale(settings.language), {
    style: "currency",
    currency: settings.currency,
  }).resolvedOptions().maximumFractionDigits;
  return new Intl.NumberFormat(getLocale(settings.language), {
    style: "currency",
    currency: settings.currency,
    notation: "compact",
    maximumFractionDigits: Math.min(1, currencyDigits),
  }).format(Number(value));
};

export const formatDate = (value, options, settings = getAppSettings()) =>
  new Intl.DateTimeFormat(getLocale(settings.language), options).format(new Date(value));

export const formatDateTime = (value, options, settings = getAppSettings()) =>
  new Intl.DateTimeFormat(getLocale(settings.language), {
    dateStyle: "short",
    timeStyle: "short",
    ...options,
  }).format(new Date(value));
