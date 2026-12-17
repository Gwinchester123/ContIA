import assert from "node:assert/strict";
import test from "node:test";
import {
  clearSessionUser,
  getProducts,
  getSessionProfile,
  removeLegacyToken,
  restoreSession,
  apiFetch,
  cookieFetch,
  logout,
  saveProducts,
  setSessionUser,
} from "./financeStorage.js";
import { apiUrl } from "./api.js";

test("repete uma falha de rede na validação, sem repetir o POST de refresh", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  await assert.rejects(cookieFetch(apiUrl("/auth/me")), TypeError);
  assert.equal(fetchMock.mock.callCount(), 2);
  await assert.rejects(cookieFetch(apiUrl("/auth/refresh"), { method: "POST" }), TypeError);
  assert.equal(fetchMock.mock.callCount(), 3);
});

test("a validação pode se recuperar de indisponibilidade temporária e respeita 401", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 401 }));
  fetchMock.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  assert.equal((await cookieFetch(apiUrl("/auth/me"))).status, 401);
  assert.equal(fetchMock.mock.callCount(), 2);
});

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

test("reabrir o site valida os cookies, renova só quando necessário e aceita visitantes", async (t) => {
  const storage = globalThis.localStorage;
  const session = globalThis.sessionStorage;
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  t.after(() => {
    globalThis.localStorage = storage;
    globalThis.sessionStorage = session;
  });
  const owner = { id: 42, perfil: "PROPRIETARIO" };
  const employee = { id: 7, perfil: "FUNCIONARIO", estabelecimentoId: 9 };
  const responses = [
    Response.json(owner),
    new Response(null, { status: 401 }),
    new Response(null, { status: 204 }),
    Response.json(employee),
    new Response(null, { status: 401 }),
    new Response(null, { status: 401 }),
  ];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.credentials, "include");
    calls.push(url);
    return responses.shift();
  });
  const me = apiUrl("/auth/me");
  const refresh = apiUrl("/auth/refresh");
  assert.deepEqual(await restoreSession(), owner);
  assert.deepEqual(calls, [me]);
  assert.deepEqual(await restoreSession(), employee);
  assert.deepEqual(calls, [me, me, refresh, me]);
  setSessionUser(employee);
  assert.equal(await restoreSession(), null);
  assert.equal(getSessionProfile(), "");
  assert.deepEqual(calls, [me, me, refresh, me, me, refresh]);
});

test("persists profile without storing the access token", () => {
  withStorage((localStorage, sessionStorage) => {
    setSessionUser({ id: 42, nome: "Ana", token: "token-123", perfil: "PROPRIETARIO" });
    sessionStorage.values.clear();

    assert.equal(localStorage.getItem("contia-session-token"), null);
    assert.equal(getSessionProfile(), "PROPRIETARIO");
  });
});

test("discards legacy tokens", () => {
  withStorage((localStorage, sessionStorage) => {
    sessionStorage.setItem("contia-session-token", "legacy-token");

    removeLegacyToken();
    assert.equal(localStorage.getItem("contia-session-token"), null);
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

test("renova uma vez para duas requisições simultâneas e repete ambas", async () => {
  const original = globalThis.fetch;
  const storage = globalThis.localStorage;
  const session = globalThis.sessionStorage;
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  let refreshes = 0;
  let requests = 0;
  try {
    setSessionUser({ id: 42, perfil: "PROPRIETARIO" });
    globalThis.fetch = async (url, options) => {
      assert.equal(options.credentials, "include");
      assert.equal(options.headers.get("X-Contia"), "1");
      assert.equal(options.headers.has("Authorization"), false);
      if (url.endsWith("/auth/refresh")) {
        refreshes++;
        return new Response(null, { status: 204 });
      }
      if (url.endsWith("/auth/me")) return new Response(null, { status: 401 });
      requests++;
      return new Response(null, { status: refreshes ? 200 : 401 });
    };
    const results = await Promise.all([apiFetch("/api/vendas"), apiFetch("/api/despesas")]);
    assert.deepEqual(results.map(r => r.status), [200, 200]);
    assert.equal(refreshes, 1);
    assert.equal(requests, 4);
  } finally {
    globalThis.fetch = original;
    globalThis.localStorage = storage;
    globalThis.sessionStorage = session;
  }
});

test("resposta perdida mantém o identificador da operação e logout invalida respostas antigas", async (t) => {
  const storage = globalThis.localStorage;
  const session = globalThis.sessionStorage;
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  const ids = [];
  let finish;
  try {
    setSessionUser({ id: 41, perfil: "PROPRIETARIO" });
    t.mock.method(globalThis, "fetch", async (url, options) => {
      if (url.endsWith("/refresh/logout")) return new Response(null, { status: 204 });
      if (url.endsWith("/vendas")) return new Promise(resolve => { finish = resolve; });
      if (url.endsWith("/refresh")) {
        ids.push(options.headers.get("X-Refresh-Id"));
        if (ids.length === 1) throw new TypeError("Failed to fetch");
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: ids.length === 2 ? 200 : 401 });
    });
    assert.equal((await apiFetch(apiUrl("/auth/me"))).status, 200);
    assert.ok(ids[0]);
    assert.equal(ids[0], ids[1]);
    const old = apiFetch(apiUrl("/vendas"));
    await logout();
    finish(new Response(null, { status: 200 }));
    await assert.rejects(old, { name: "AbortError" });
  } finally {
    globalThis.localStorage = storage;
    globalThis.sessionStorage = session;
  }
});
