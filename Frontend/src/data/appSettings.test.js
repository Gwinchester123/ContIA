import assert from "node:assert/strict";
import test from "node:test";
import { clearSessionUser, setSessionUser } from "./financeStorage.js";
import { formatCurrency, getAppSettings, saveAppSettings } from "./appSettings.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

const withStorage = (run) => {
  const previous = {
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
    window: globalThis.window,
  };
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  globalThis.window = { dispatchEvent() {} };
  try {
    run(globalThis.localStorage);
  } finally {
    globalThis.localStorage = previous.localStorage;
    globalThis.sessionStorage = previous.sessionStorage;
    globalThis.window = previous.window;
  }
};

test("persists preferences separately for each user and keeps them after logout", () => {
  withStorage((storage) => {
    setSessionUser("user-a");
    saveAppSettings({ language: "en", currency: "USD" });
    setSessionUser("user-b");
    assert.deepEqual(getAppSettings(), { language: "pt-BR", currency: "BRL" });
    saveAppSettings({ language: "es", currency: "EUR" });
    clearSessionUser();
    assert.deepEqual(getAppSettings("user-a"), { language: "en", currency: "USD" });
    assert.deepEqual(getAppSettings("user-b"), { language: "es", currency: "EUR" });
    assert.equal(storage.getItem("contia:app-settings:user-a") !== null, true);
  });
});

test("formats the unchanged numeric amount using the selected locale and currency", () => {
  const brazilian = formatCurrency(1250, { language: "pt-BR", currency: "BRL" });
  const american = formatCurrency(1250, { language: "en", currency: "USD" });
  const spanish = formatCurrency(1250, { language: "es", currency: "EUR" });
  assert.match(brazilian, /R\$/);
  assert.match(american, /\$/);
  assert.match(spanish, /€/);
});
