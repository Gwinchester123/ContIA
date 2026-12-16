import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isIP } from "node:net";
import nodemailer from "nodemailer";

const hopByHopHeaders = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function sendJson(res, status, error) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ error }));
}

function getBackendOrigin(value) {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("BACKEND_URL must be an HTTP(S) origin without a path.");
  }
  return url.origin;
}

function getRequestBody(req) {
  if (req.body !== undefined) {
    if (
      typeof req.body === "string" ||
      Buffer.isBuffer(req.body) ||
      req.body instanceof Uint8Array
    ) {
      return req.body;
    }
    return Buffer.from(JSON.stringify(req.body));
  }
  return Readable.toWeb(req);
}

function sendResponse(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
      return JSON.parse(req.body.toString());
    }
    if (req.body && typeof req.body === "object") return req.body;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new RangeError("Request body is too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function getMailTransport(configuration) {
  const host = configuration.SMTP_HOST?.trim();
  const port = Number(configuration.SMTP_PORT || 587);
  const user = configuration.SMTP_USER?.trim();
  const pass = configuration.SMTP_PASS;
  const from = configuration.SMTP_FROM?.trim();
  const frontendUrl = configuration.CONTIA_FRONTEND_URL?.trim();

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !pass || !from) {
    throw new Error("SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM must be configured.");
  }
  if (!frontendUrl) throw new Error("CONTIA_FRONTEND_URL must be configured.");

  const resetUrl = new URL("/redefinir-senha", frontendUrl);
  if (!["http:", "https:"].includes(resetUrl.protocol) || resetUrl.username || resetUrl.password) {
    throw new Error("CONTIA_FRONTEND_URL must be an HTTP(S) URL.");
  }

  return {
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: configuration.SMTP_SECURE === "true" || port === 465,
      auth: { user, pass },
    }),
    from,
    resetUrl,
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function proxyIdentity(req, configuration) {
  if (configuration.VERCEL !== "1") return {};
  const ip = req.headers?.["x-vercel-forwarded-for"]?.split(",")[0].trim();
  const secret = configuration.CONTIA_INTERNAL_API_SECRET?.trim();
  if (!ip || !isIP(ip) || !secret || secret.length < 32) return {};
  return { "X-Contia-IP": ip, "X-Contia-Proxy": secret };
}

function limited(upstream, res) {
  if (upstream.status !== 429) return false;
  res.setHeader("Retry-After", upstream.headers.get("retry-after") || "60");
  sendJson(res, 429, "Muitas tentativas. Aguarde e tente novamente.");
  return true;
}

async function handlePasswordReset(req, res, configuration, backendOrigin) {
  if ((req.method || "GET").toUpperCase() !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, "Método não permitido.");
    return;
  }

  const internalSecret = configuration.CONTIA_INTERNAL_API_SECRET?.trim();
  if (!internalSecret || internalSecret.length < 32) {
    console.error("Password recovery is unavailable: CONTIA_INTERNAL_API_SECRET must contain at least 32 characters.");
    sendJson(res, 503, "A recuperação de senha está indisponível no momento.");
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) {
      sendJson(res, 400, "Requisição inválida.");
      return;
    }
    throw error;
  }

  if (body?.action !== "request" && body?.action !== "reset") {
    sendJson(res, 400, "Ação de recuperação inválida.");
    return;
  }

  if (body.action === "request") {
    if (typeof body.email !== "string" || body.email.trim().length > 254) {
      sendJson(res, 400, "Informe um e-mail válido.");
      return;
    }
    let mail;
    try {
      mail = getMailTransport(configuration);
    } catch (error) {
      console.error("Password recovery mail configuration is invalid:", error);
      sendJson(res, 503, "O envio de e-mails de recuperação não está configurado.");
      return;
    }

    let upstream;
    try {
      upstream = await fetch(new URL("/api/internal/password-reset/request", backendOrigin), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Internal-Api-Secret": internalSecret,
          ...proxyIdentity(req, configuration),
        },
        body: JSON.stringify({ email: body.email }),
      });
    } catch (error) {
      console.error("Backend password recovery request failed:", error);
      sendJson(res, 502, "Não foi possível solicitar a recuperação de senha.");
      return;
    }
    if (limited(upstream, res)) return;
    if (upstream.status === 204) {
      sendResponse(res, 200, { message: "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação." });
      return;
    }
    if (!upstream.ok) {
      console.error("Backend password recovery request failed:", upstream.status);
      sendJson(res, 502, "Não foi possível solicitar a recuperação de senha.");
      return;
    }

    const recovery = await upstream.json();
    mail.resetUrl.searchParams.set("token", recovery.token);
    const escapedName = escapeHtml(recovery.name);
    try {
      await mail.transporter.sendMail({
        from: mail.from,
        to: recovery.email,
        subject: "Recuperação de senha do ContIA",
        text: `Olá, ${recovery.name}.\n\nPara criar uma nova senha, acesse: ${mail.resetUrl.href}\n\nO link expira em 30 minutos e só pode ser usado uma vez. Se você não solicitou a recuperação, ignore este e-mail.`,
        html: `<p>Olá, ${escapedName}.</p><p>Para criar uma nova senha, <a href="${escapeHtml(mail.resetUrl.href)}">acesse este link</a>.</p><p>O link expira em 30 minutos e só pode ser usado uma vez. Se você não solicitou a recuperação, ignore este e-mail.</p>`,
      });
    } catch (error) {
      console.error("Password recovery email could not be sent:", error);
      sendJson(res, 503, "Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde.");
      return;
    } finally {
      mail.transporter.close();
    }
    sendResponse(res, 200, { message: "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação." });
    return;
  }

  if (
    typeof body.token !== "string" ||
    typeof body.password !== "string" ||
    body.token.length > 200 ||
    body.password.length > 100
  ) {
    sendJson(res, 400, "Token ou senha inválidos.");
    return;
  }

  let upstream;
  try {
    upstream = await fetch(new URL("/api/internal/password-reset/confirm", backendOrigin), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Api-Secret": internalSecret,
          ...proxyIdentity(req, configuration),
      },
      body: JSON.stringify({ token: body.token, password: body.password }),
    });
  } catch (error) {
    console.error("Backend password reset failed:", error);
    sendJson(res, 502, "Não foi possível redefinir a senha.");
    return;
  }
  if (limited(upstream, res)) return;
  if (upstream.status === 204) {
    sendResponse(res, 200, { message: "Senha redefinida com sucesso." });
    return;
  }
  if (upstream.status === 400) {
    sendJson(res, 400, "O link de recuperação é inválido ou expirou, ou a senha não atende aos requisitos.");
    return;
  }
  console.error("Backend password reset failed:", upstream.status);
  sendJson(res, 502, "Não foi possível redefinir a senha.");
}

export function getProxyTargetUrl(requestUrl, backendOrigin) {
  const incomingUrl = new URL(requestUrl, backendOrigin);
  const proxyPath = incomingUrl.searchParams.get("_proxyPath");
  if (proxyPath === null) return null;

  const encodedPath = proxyPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const targetUrl = new URL(`/api/${encodedPath}`, backendOrigin);
  const isApiPath =
    targetUrl.pathname === "/api" || targetUrl.pathname.startsWith("/api/");
  if (targetUrl.origin !== backendOrigin || !isApiPath) return null;

  for (const [name, value] of incomingUrl.searchParams) {
    if (name !== "_proxyPath") targetUrl.searchParams.append(name, value);
  }
  return targetUrl;
}

export default async function handler(req, res, configuration = process.env) {
  const backendUrl = configuration.BACKEND_URL?.trim();
  if (!backendUrl) {
    sendJson(res, 503, "Backend proxy is not configured. Set BACKEND_URL.");
    return;
  }

  let backendOrigin;
  try {
    backendOrigin = getBackendOrigin(backendUrl);
  } catch (error) {
    console.error("Invalid BACKEND_URL configuration:", error);
    sendJson(res, 500, "BACKEND_URL must be an HTTP(S) origin without a path.");
    return;
  }

  const method = (req.method || "GET").toUpperCase();
  const targetUrl = getProxyTargetUrl(
    req.url || "/api/_proxy",
    backendOrigin,
  );
  if (!targetUrl || targetUrl.pathname.startsWith("/api/internal/")) {
    sendJson(res, 404, "Not found.");
    return;
  }
  const deployed = configuration.VERCEL === "1";
  const origin = req.headers?.origin;
  const trusted = configuration.CONTIA_FRONTEND_URL?.trim().replace(/\/+$/, "");
  const write = !["GET", "HEAD", "OPTIONS"].includes(method);
  if (deployed && (!backendOrigin.startsWith("https://") || !trusted?.startsWith("https://")
      || (configuration.CONTIA_INTERNAL_API_SECRET?.trim().length ?? 0) < 32)) {
    sendJson(res, 503, "Configuração do proxy incompleta.");
    return;
  }
  if (deployed && ((origin && origin !== trusted) || (write && (!origin || req.headers?.["x-contia"] !== "1")))) {
    sendJson(res, 403, "Origem ou cabeçalho inválido.");
    return;
  }
  if (targetUrl.pathname === "/api/password-reset") {
    await handlePasswordReset(req, res, configuration, backendOrigin);
    return;
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) {
      headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
  }
  const connectionHeaders = headers.get("connection")?.split(",") || [];
  for (const name of connectionHeaders) {
    headers.delete(name.trim());
  }
  for (const name of hopByHopHeaders) {
    headers.delete(name);
  }
  headers.delete("host");
  // Não aceite segredos, endereços encaminhados ou cookies de outros serviços do navegador.
  for (const key of ["x-internal-api-secret", "x-contia-proxy", "x-contia-ip", "forwarded",
    "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-vercel-forwarded-for"]) {
    headers.delete(key);
  }
  if (method === "POST" && ["/api/proprietarios", "/api/proprietarios/login", "/api/funcionarios/login",
    "/api/auth/refresh"].includes(targetUrl.pathname)) {
    for (const [name, value] of Object.entries(proxyIdentity(req, configuration))) headers.set(name, value);
  }
  const refreshPath = ["/api/auth/refresh", "/api/auth/refresh/logout"].includes(targetUrl.pathname);
  const cookies = (headers.get("cookie") || "").split(";").map(item => item.trim())
    .filter(item => item.startsWith("access_token=") || (refreshPath && item.startsWith("refresh_token=")));
  headers.delete("cookie");
  if (cookies.length) headers.set("cookie", cookies.join("; "));
  headers.delete("content-length");

  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? getRequestBody(req) : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
      redirect: "manual",
    });

    const responseHeaders = {};
    upstream.headers.forEach((value, name) => {
      if (
        !hopByHopHeaders.has(name.toLowerCase()) &&
        name !== "content-length" &&
        name !== "content-encoding" &&
        name !== "set-cookie"
      ) {
        responseHeaders[name] = value;
      }
    });
    const sessionCookies = upstream.headers.getSetCookie()
      .filter(cookie => /^(access_token|refresh_token)=/.test(cookie));
    if (sessionCookies.length) {
      responseHeaders["set-cookie"] = sessionCookies;
    }

    responseHeaders["cache-control"] = "private, no-store";
    res.writeHead(upstream.status, responseHeaders);
    if (method === "HEAD" || !upstream.body) {
      res.end();
      return;
    }
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    console.error("API proxy request failed:", error);
    if (res.headersSent) {
      res.destroy(error);
      return;
    }
    sendJson(res, 502, "The backend API is unavailable.");
  }
}
