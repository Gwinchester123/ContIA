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
