import assert from "node:assert/strict";
import test from "node:test";
import apiProxy, { getProxyTargetUrl } from "../../api/proxy.js";

test("rewrites nested API paths and preserves query parameters", () => {
  const target = getProxyTargetUrl(
    "/api/proxy?_proxyPath=funcionarios%2Flogin&source=web",
    "https://backend.example.com",
  );

  assert.equal(
    target.href,
    "https://backend.example.com/api/funcionarios/login?source=web",
  );
});

test("rejects requests without a proxy path or attempting to leave /api", () => {
  assert.equal(
    getProxyTargetUrl("/api/proxy", "https://backend.example.com"),
    null,
  );
  assert.equal(
    getProxyTargetUrl(
      "/api/proxy?_proxyPath=..%2Fadmin",
      "https://backend.example.com",
    ),
    null,
  );
});

test("sends password changes to the protected backend endpoint", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamRequest;
  globalThis.fetch = async (url, options) => {
    upstreamRequest = { url: String(url), options };
    return { status: 204 };
  };
  const response = {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body) {
      this.body = body;
    },
  };

  try {
    await apiProxy({
      method: "POST",
      url: "/api/proxy?_proxyPath=password-reset",
      body: { action: "reset", token: "one-time-token", password: "nova-senha-segura" },
    }, response, {
      BACKEND_URL: "https://backend.example.com",
      CONTIA_INTERNAL_API_SECRET: "server-only-secret-with-at-least-32-characters",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(upstreamRequest.url, "https://backend.example.com/api/internal/password-reset/confirm");
  assert.equal(
    upstreamRequest.options.headers["X-Internal-Api-Secret"],
    "server-only-secret-with-at-least-32-characters",
  );
  assert.deepEqual(JSON.parse(upstreamRequest.options.body), {
    token: "one-time-token",
    password: "nova-senha-segura",
  });
  assert.deepEqual(JSON.parse(response.body), { message: "Senha redefinida com sucesso." });
});

const deployment = {
  VERCEL: "1",
  BACKEND_URL: "https://backend.example.com",
  CONTIA_FRONTEND_URL: "https://contia.example.com",
  CONTIA_INTERNAL_API_SECRET: "test-only-internal-secret-32-characters",
};

async function proxyPost(path, headers) {
  const response = {
    setHeader() {},
    writeHead(status, values) { this.statusCode = status; this.headers = values; },
    end() {},
  };
  await apiProxy({
    method: "POST", headers, body: {}, url: "/api/proxy?_proxyPath=" + path,
  }, response, deployment);
  return response;
}

test("proxy recusa origem externa, escrita sem cabeçalho e rotas internas", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async () => new Response());
  assert.equal((await proxyPost("auth/refresh", { origin: "https://outra.example", "x-contia": "1" })).statusCode, 403);
  assert.equal((await proxyPost("auth/refresh", { origin: deployment.CONTIA_FRONTEND_URL })).statusCode, 403);
  assert.equal((await proxyPost("internal/password-reset/request", {})).statusCode, 404);
  assert.equal(upstream.mock.callCount(), 0);
});

test("proxy mantém os cookies separados, restringe refresh e substitui cabeçalhos privados", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async () => {
    const result = new Response(null, { status: 204 });
    result.headers.append("set-cookie", "access_token=a; Path=/api; HttpOnly; Secure");
    result.headers.append("set-cookie", "refresh_token=b; Path=/api/auth/refresh; HttpOnly; Secure");
    return result;
  });
  const headers = {
    origin: deployment.CONTIA_FRONTEND_URL, "x-contia": "1", "x-contia-proxy": "fake",
    "x-vercel-forwarded-for": "192.0.2.1", "x-contia-ip": "fake", "x-internal-api-secret": "fake",
    cookie: "foreign=x; access_token=a; refresh_token=b",
  };
  const res = await proxyPost("auth/refresh", headers);
  assert.equal(res.statusCode, 204);
  assert.equal(res.headers["set-cookie"].length, 2);
  assert.equal(res.headers["cache-control"], "private, no-store");
  const sent = upstream.mock.calls[0].arguments[1].headers;
  assert.equal(sent.get("cookie"), "access_token=a; refresh_token=b");
  assert.equal(sent.get("x-contia-ip"), "192.0.2.1");
  assert.equal(sent.get("x-contia-proxy"), deployment.CONTIA_INTERNAL_API_SECRET);
  assert.equal(sent.get("origin"), deployment.CONTIA_FRONTEND_URL);
  assert.equal(sent.get("x-internal-api-secret"), null);
  await proxyPost("vendas", headers);
  const vendas = upstream.mock.calls[1].arguments[1].headers;
  assert.equal(vendas.get("cookie"), "access_token=a");
  assert.equal(vendas.get("x-contia-proxy"), null);
});
