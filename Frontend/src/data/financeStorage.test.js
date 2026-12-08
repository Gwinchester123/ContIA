import assert from "node:assert/strict";
import test from "node:test";
import {
  clearSessionUser,
  getProducts,
  getSessionProfile,
  getSessionToken,
  saveProducts,
  setSessionUser,
} from "./financeStorage.js";

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

const withStorage = (run) => {
  const localStorageAnterior = globalThis.localStorage;
  const sessionStorageAnterior = globalThis.sessionStorage;
  const windowAnterior = globalThis.window;
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  globalThis.window = { dispatchEvent() {} };
  try {
    run(globalThis.localStorage, globalThis.sessionStorage);
  } finally {
    globalThis.localStorage = localStorageAnterior;
    globalThis.sessionStorage = sessionStorageAnterior;
    globalThis.window = windowAnterior;
  }
};

test("keeps authenticated session in persistent storage", () => {
  withStorage((localStorage, sessionStorage) => {
    setSessionUser({ id: 42, nome: "Ana", token: "token-123", perfil: "PROPRIETARIO" });
    sessionStorage.values.clear();

    assert.equal(localStorage.getItem("contia-session-token"), "token-123");
    assert.equal(getSessionToken(), "token-123");
    assert.equal(getSessionProfile(), "PROPRIETARIO");
  });
});

test("migrates an existing session from session storage", () => {
  withStorage((localStorage, sessionStorage) => {
    sessionStorage.setItem("contia-session-token", "legacy-token");

    assert.equal(getSessionToken(), "legacy-token");
    assert.equal(localStorage.getItem("contia-session-token"), "legacy-token");
    assert.equal(sessionStorage.getItem("contia-session-token"), null);
  });
});

test("logout removes persistent and legacy session values", () => {
  withStorage((localStorage, sessionStorage) => {
    localStorage.setItem("contia-session-token", "current-token");
    sessionStorage.setItem("contia-session-token", "legacy-token");

    clearSessionUser();

    assert.equal(localStorage.getItem("contia-session-token"), null);
    assert.equal(sessionStorage.getItem("contia-session-token"), null);
  });
});

test("persists product catalogs separately by establishment and user", () => {
  withStorage(() => {
    setSessionUser("user-a");
    const products = [{ id: "coffee", nome: "Café", preco: 5, icone: "coffee" }];
    saveProducts(products, "store-a");

    assert.deepEqual(getProducts("store-a"), products);
    assert.deepEqual(getProducts("store-b"), []);

    setSessionUser("user-b");
    assert.deepEqual(getProducts("store-a"), []);
  });
});
