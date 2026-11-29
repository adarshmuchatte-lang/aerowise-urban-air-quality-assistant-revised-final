import { answerWithAI, validateAdvicePayload } from "../server.mjs";

const MAX_REQUEST_BYTES = 12_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;
const clients = new Map();
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https://air-quality-api.open-meteo.com https://geocoding-api.open-meteo.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
};

function json(body, status = 200, extraHeaders = {}) {
  return Response.json(body, {
    status,
    headers: { ...SECURITY_HEADERS, "Cache-Control": "no-store", ...extraHeaders }
  });
}

function clientKey(request) {
  // Vercel appends the connecting client address to x-forwarded-for.
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate = forwarded?.split(",").at(-1)?.trim();
  return (candidate || "unknown").slice(0, 128);
}

function allowRequest(key, now = Date.now()) {
  const current = clients.get(key);
  if (!current || current.expiresAt <= now) {
    clients.set(key, { count: 1, expiresAt: now + RATE_LIMIT_WINDOW_MS });
    if (clients.size > 10_000) {
      for (const [client, entry] of clients) if (entry.expiresAt <= now) clients.delete(client);
      while (clients.size > 10_000) clients.delete(clients.keys().next().value);
    }
    return true;
  }
  if (current.count >= MAX_REQUESTS_PER_WINDOW) return false;
  current.count += 1;
  return true;
}

export async function POST(request) {
  if (request.method !== "POST") {
    return json({ mode: "error", error: "Method not allowed." }, 405, { Allow: "POST" });
  }
  const contentType = (request.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ mode: "error", error: "Send a JSON request body." }, 415);
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return json({ mode: "error", error: "Request body is too large." }, 413);
  }
  if (!allowRequest(clientKey(request))) {
    return json(
      { mode: "error", error: "Too many assistant requests. Please try again in a minute." },
      429,
      { "Retry-After": "60" }
    );
  }

  let payload;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
      return json({ mode: "error", error: "Request body is too large." }, 413);
    }
    payload = JSON.parse(raw || "{}");
  } catch {
    return json({ mode: "error", error: "Request body must be valid JSON." }, 400);
  }

  try {
    const safePayload = validateAdvicePayload(payload);
    const result = await answerWithAI(safePayload, {
      apiKey: process.env.OPENAI_API_KEY || "",
      model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
      fetchImpl: fetch,
      timeoutMs: 12_000
    });
    return json(result);
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 502;
    const message = status < 500 ? error.message : "The assistant is temporarily unavailable. Please try again.";
    return json({ mode: "error", error: message }, status);
  }
}
