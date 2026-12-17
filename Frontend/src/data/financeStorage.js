import { apiUrl } from "./api.js";

const SESSION_USER_KEY = "contia-session-user";
const STORAGE_EVENT = "contia-finance-updated";
export const SESSION_USER_CHANGED_EVENT = "contia-session-user-changed";

const notifySessionUserChanged = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_USER_CHANGED_EVENT));
};

const getSessionValue = (key) => {
  const value = localStorage.getItem(key);
  if (value !== null) return value;
  const legacyValue = sessionStorage.getItem(key);
  if (legacyValue !== null) {
    localStorage.setItem(key, legacyValue);
    sessionStorage.removeItem(key);
  }
  return legacyValue || "";
};

export const createId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
export const getSessionUser = () =>
  getSessionValue(SESSION_USER_KEY);
export const getSessionEstablishment = () =>
  getSessionValue("contia-session-establishment-id");
export const removeLegacyToken = () => {
  localStorage.removeItem("contia-session-token");
  sessionStorage.removeItem("contia-session-token");
};

export const setSessionUser = (userOrId) => {
  removeLegacyToken();
  const userId = typeof userOrId === "object" ? userOrId?.id : userOrId;

  localStorage.setItem(SESSION_USER_KEY, String(userId || "").trim());

  if (typeof userOrId === "object" && userOrId?.nome) {
    localStorage.setItem("contia-session-name", userOrId.nome);
  }
  if (userOrId?.perfil) {
    localStorage.setItem("contia-session-profile", userOrId.perfil || "PROPRIETARIO");
    if (userOrId.estabelecimentoId) {
      localStorage.setItem("contia-session-establishment-id", String(userOrId.estabelecimentoId));
    } else {
      localStorage.removeItem("contia-session-establishment-id");
    }
  }
  notifySessionUserChanged();
};

export const getSessionProfile = () => getSessionValue("contia-session-profile");

export const cookieFetch = async (url, options = {}) => {
  const headers = new Headers(options.headers);
  headers.set("X-Contia", "1");
  const request = { ...options, credentials: "include", headers };
  if (url !== apiUrl("/auth/me") || (request.method ?? "GET") !== "GET") {
    return fetch(url, request);
  }

  // Só a consulta de sessão pode ser repetida após uma falha de transporte.
  try {
    const response = await fetch(url, request);
    if (![502, 503, 504].includes(response.status)) return response;
  } catch (error) {
    if (!(error instanceof TypeError) || request.signal?.aborted) throw error;
  }
  await new Promise(resolve => setTimeout(resolve, 350));
  return fetch(url, request);
};

export const REVISION_KEY = "contia-session-revision";
const REFRESH_ATTEMPT = "contia-refresh-attempt";
const revision = () => localStorage.getItem(REVISION_KEY);
const advanceRevision = () => {
  localStorage.setItem(REVISION_KEY, createId());
  localStorage.removeItem(REFRESH_ATTEMPT);
};

const checkRevision = (expected) => {
  if (expected !== revision()) throw new DOMException("A sessão mudou.", "AbortError");
};

let pendingRefresh;
const withSessionLock = (action) => globalThis.navigator?.locks
  ? navigator.locks.request("contia-session", action)
  : action();

export const authenticate = (request) => withSessionLock(async () => {
  const response = await request();
  if (!response.ok) {
    if (response.status === 429) throw new Error("Muitas tentativas. Aguarde e tente novamente.");
    throw new Error((await response.text()) || "Não foi possível autenticar.");
  }
  const account = await response.json();
  advanceRevision();
  setSessionUser(account);
  return account;
});

async function rotate(expected) {
  checkRevision(expected);
  // A mesma operação pode ser retomada após perda da resposta, inclusive em outra aba.
  const [stored, started] = (localStorage.getItem(REFRESH_ATTEMPT) || "").split(":");
  const id = stored && Date.now() - Number(started) < 30000 ? stored : crypto.randomUUID();
  if (id !== stored) localStorage.setItem(REFRESH_ATTEMPT, id + ":" + Date.now());
  const response = await cookieFetch(apiUrl("/auth/refresh"), {
    method: "POST", headers: { "X-Refresh-Id": id },
  });
  checkRevision(expected);
  if (response.ok || response.status === 401) localStorage.removeItem(REFRESH_ATTEMPT);
  return response;
}

const renewSession = (expected) => {
  if (pendingRefresh?.revision === expected) return pendingRefresh.promise;
  const promise = withSessionLock(async () => {
    checkRevision(expected);
    const current = await cookieFetch(apiUrl("/auth/me"));
    if (current.status !== 401) return current;
    try {
      const result = await rotate(expected);
      if (![502, 503, 504].includes(result.status)) return result;
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    // A primeira resposta pode ter instalado os cookies antes da interrupção.
    checkRevision(expected);
    const recovered = await cookieFetch(apiUrl("/auth/me"));
    return recovered.status === 401 ? rotate(expected) : recovered;
  }).finally(() => {
    if (pendingRefresh?.promise === promise) pendingRefresh = undefined;
  });
  pendingRefresh = { revision: expected, promise };
  return promise;
};

// A página de entrada aceita visitantes. Um 401 aqui não deve redirecionar
// para /login novamente como acontece em uma requisição do painel.
export const restoreSession = async () => {
  const expected = revision();
  const current = await renewSession(expected);
  checkRevision(expected);
  const response = current.status === 204
    ? await cookieFetch(apiUrl("/auth/me"))
    : current.clone();
  checkRevision(expected);
  if (response.status === 401 || response.status === 403) {
    if (getSessionUser()) clearSessionUser();
    return null;
  }
  if (!response.ok) throw new Error("Não foi possível validar a sessão.");
  const account = await response.json();
  checkRevision(expected);
  if (!account.id || !["PROPRIETARIO", "FUNCIONARIO"].includes(account.perfil)) {
    throw new Error("Resposta de sessão inválida.");
  }
  return account;
};

export const apiFetch = async (url, options = {}) => {
  const expected = revision();
  const response = await cookieFetch(url, options);
  checkRevision(expected);
  if (response.status !== 401) return response;
  const renewed = await renewSession(expected);
  checkRevision(expected);
  if (!renewed.ok && renewed.status !== 401) throw new Error("Não foi possível renovar a sessão.");
  const result = renewed.ok ? await cookieFetch(url, options) : response;
  checkRevision(expected);
  if (result.status === 401) {
    clearSessionUser();
    if (typeof window !== "undefined") window.location?.replace("/login");
  }
  return result;
};

export const logout = () => withSessionLock(async () => {
  const response = await cookieFetch(apiUrl("/auth/refresh/logout"), { method: "POST" });
  if (!response.ok) throw new Error("Não foi possível sair.");
  clearSessionUser();
});

export const getSessionName = () => {
  return getSessionValue("contia-session-name") || "Proprietário";
};
export const clearSessionUser = () => {
  if (getSessionUser()) advanceRevision();
  localStorage.removeItem(REFRESH_ATTEMPT);
  for (const key of [
    SESSION_USER_KEY,
    "contia-session-name",
    "contia-session-token",
    "contia-session-profile",
    "contia-session-establishment-id",
  ]) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
  notifySessionUserChanged();
};

const storageKey = (collection, userId = getSessionUser()) =>
  `contia:${collection}:${userId}`;
const legacyStorageKey = (collection, email) => `contia:${collection}:${email}`;
export const notifyFinanceChanged = () =>
  window.dispatchEvent(new Event(STORAGE_EVENT));

const getStoredCollection = (collection, userId = getSessionUser()) => {
  if (!userId) return [];
  try {
    const current = localStorage.getItem(storageKey(collection, userId));
    if (current !== null) return JSON.parse(current);

    const accounts = JSON.parse(localStorage.getItem("contia-users") || "[]");
    const account = accounts.find((user) => user.id === userId);
    if (!account) return [];
    const legacy = localStorage.getItem(
      legacyStorageKey(collection, account.email),
    );
    if (!legacy) return [];
    const records = JSON.parse(legacy);
    localStorage.setItem(
      storageKey(collection, userId),
      JSON.stringify(records),
    );
    return records;
  } catch {
    return [];
  }
};

export const getSales = (userId) => getStoredCollection("vendas", userId);
export const getExpenses = (userId) => getStoredCollection("despesas", userId);
export const getProducts = (establishmentId, userId) => {
  if (!establishmentId) return [];
  const products = getStoredCollection(`produtos:${establishmentId}`, userId);
  return Array.isArray(products) ? products : [];
};
export const saveSales = (sales, userId) => {
  localStorage.setItem(storageKey("vendas", userId), JSON.stringify(sales));
  notifyFinanceChanged();
};
export const saveProducts = (products, establishmentId, userId) => {
  if (!establishmentId) throw new Error("Selecione um estabelecimento para salvar os produtos.");
  localStorage.setItem(
    storageKey(`produtos:${establishmentId}`, userId),
    JSON.stringify(products),
  );
  notifyFinanceChanged();
};
export const saveExpenses = (expenses, userId) => {
  localStorage.setItem(
    storageKey("despesas", userId),
    JSON.stringify(expenses),
  );
  notifyFinanceChanged();
};
export const addSale = (sale) =>
  saveSales([
    { ...sale, id: createId(), createdAt: new Date().toISOString() },
    ...getSales(),
  ]);
export const removeSale = (id) =>
  saveSales(getSales().filter((sale) => sale.id !== id));
export const addExpense = (expense) =>
  saveExpenses([
    { ...expense, id: createId(), createdAt: new Date().toISOString() },
    ...getExpenses(),
  ]);
export const removeExpense = (id) =>
  saveExpenses(getExpenses().filter((expense) => expense.id !== id));

const CATEGORIAS_CUSTO_DIRETO = new Set([
  "ingredientes",
  "materiais",
  "insumos",
  "embalagens",
]);

export const normalizarCategoriaDespesa = (categoria) =>
  String(categoria || "").trim().toLocaleLowerCase("pt-BR");

export const isPurchaseOrCost = (expense) =>
  CATEGORIAS_CUSTO_DIRETO.has(normalizarCategoriaDespesa(expense?.categoria));

export const getExpenseBreakdown = (expenses) =>
  expenses.reduce(
    (totais, expense) => {
      const chave = isPurchaseOrCost(expense) ? "compras" : "outras";
      totais[chave] += Number(expense.valor || 0);
      return totais;
    },
    { compras: 0, outras: 0 },
  );
export const getSalesTotal = (sales) =>
  sales.reduce((total, sale) => total + Number(sale.total || 0), 0);
export const getExpensesTotal = (expenses) =>
  expenses.reduce((total, expense) => total + Number(expense.valor || 0), 0);
export const getFinancialSummary = (sales, expenses) => {
  const faturamento = getSalesTotal(sales);
  const { compras, outras } = getExpenseBreakdown(expenses);
  return {
    faturamento,
    compras,
    outras,
    despesas: compras + outras,
    saldo: faturamento - compras - outras,
  };
};
export { STORAGE_EVENT };
