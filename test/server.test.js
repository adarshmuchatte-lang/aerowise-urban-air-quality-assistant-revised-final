import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer, validateAdvicePayload } from "../server.mjs";

function rawGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, { headers }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
    });
    request.on("error", reject);
  });
}

async function withServer(options, run) {
  const server = createServer(options);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    await run(origin);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("advice payload validation enforces field types, lengths, and numeric ranges", () => {
  assert.equal(validateAdvicePayload({ question: "  " }).question, "Create a short plan for today.");
  assert.throws(() => validateAdvicePayload(null), { status: 400 });
  assert.throws(() => validateAdvicePayload({ question: 5 }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ question: "q".repeat(801) }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ hasPurifier: "true" }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ air: { aqi: -1 } }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ air: { bestWindow: "<script>" } }), { status: 400 });
  assert.equal(validateAdvicePayload({ air: { bestWindow: "2026-02-28T23:59" } }).air.bestWindow, "2026-02-28T23:59");
  assert.equal(validateAdvicePayload({ air: { bestWindow: "2024-02-29T00:00" } }).air.bestWindow, "2024-02-29T00:00");
  assert.throws(() => validateAdvicePayload({ air: { bestWindow: "2023-02-29T00:00" } }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ air: { bestWindow: "2026-02-30T23:59" } }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ air: { bestWindow: "2026-02-28T24:00" } }), { status: 400 });
  assert.throws(() => validateAdvicePayload({ air: { bestWindow: "2026-02-28T23:59<script>" } }), { status: 400 });
});

test("HTTP routes serve app files with security headers and reject bad requests", async () => {
  await withServer({ apiKey: "" }, async (origin) => {
    const health = await fetch(`${origin}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true, aiEnabled: false });
    assert.match(health.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");

    const page = await fetch(`${origin}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    const html = await page.text();
    assert.match(html, /AeroWise/);
    assert.match(html, /<script type="module" src="\/scene\.js"><\/script>\s*<script type="module" src="\/app\.js"><\/script>/);
    const module = await fetch(`${origin}/air-core.mjs`);
    assert.equal(module.status, 200);
    assert.match(module.headers.get("content-type"), /javascript/);
    const sceneModule = await fetch(`${origin}/scene.js`);
    assert.equal(sceneModule.status, 200);
    assert.match(sceneModule.headers.get("content-type"), /javascript/);
    assert.match(await sceneModule.text(), /from "\.\/scene-math\.mjs"/);
    const sceneMath = await fetch(`${origin}/scene-math.mjs`);
    assert.equal(sceneMath.status, 200);
    assert.match(sceneMath.headers.get("content-type"), /javascript/);
    const styles = await fetch(`${origin}/styles.css`, { headers: { "accept-encoding": "gzip" } });
    assert.equal(styles.status, 200);
    assert.ok(styles.headers.get("etag"));
    assert.match(styles.headers.get("cache-control"), /max-age=300/);
    assert.match(styles.headers.get("vary"), /accept-encoding/i);
    const rawIdentityStyles = await rawGet(`${origin}/styles.css`);
    const rawGzipStyles = await rawGet(`${origin}/styles.css`, { "accept-encoding": "gzip" });
    assert.equal(rawGzipStyles.headers["content-encoding"], "gzip");
    assert.ok(rawGzipStyles.body.byteLength < rawIdentityStyles.body.byteLength);
    assert.notEqual(rawGzipStyles.headers.etag, rawIdentityStyles.headers.etag);
    const preferredGzip = await rawGet(`${origin}/styles.css`, { "accept-encoding": "br;q=0.6, gzip;q=0.9, identity;q=0.1" });
    assert.equal(preferredGzip.headers["content-encoding"], "gzip");
    const preferredBrotli = await rawGet(`${origin}/styles.css`, { "accept-encoding": "br;q=1, gzip;q=0.9, identity;q=0.1" });
    assert.equal(preferredBrotli.headers["content-encoding"], "br");
    const gzipForbidden = await rawGet(`${origin}/styles.css`, { "accept-encoding": "gzip;q=0, identity;q=1" });
    assert.equal(gzipForbidden.status, 200);
    assert.equal(gzipForbidden.headers["content-encoding"], undefined);
    assert.equal(gzipForbidden.body.byteLength, rawIdentityStyles.body.byteLength);
    const malformedQuality = await rawGet(`${origin}/styles.css`, { "accept-encoding": "gzip;q=not-a-number, br;q=1.0000, identity;q=1" });
    assert.equal(malformedQuality.status, 200);
    assert.equal(malformedQuality.headers["content-encoding"], undefined);
    const noAllowedRepresentation = await rawGet(`${origin}/styles.css`, { "accept-encoding": "gzip;q=0, br;q=0, *;q=0" });
    assert.equal(noAllowedRepresentation.status, 406);
    const cachedStyles = await fetch(`${origin}/styles.css`, {
      headers: { "accept-encoding": "gzip", "if-none-match": styles.headers.get("etag") }
    });
    assert.equal(cachedStyles.status, 304);
    const head = await fetch(`${origin}/app.js`, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");

    const malformed = await fetch(`${origin}/api/advice`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
    assert.equal(malformed.status, 400);
    const wrongType = await fetch(`${origin}/api/advice`, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" });
    assert.equal(wrongType.status, 415);
    const invalidPayload = await fetch(`${origin}/api/advice`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: 8 }) });
    assert.equal(invalidPayload.status, 400);
    const demo = await fetch(`${origin}/api/advice`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "What should I do?" }) });
    assert.equal(demo.status, 200);
    assert.equal((await demo.json()).mode, "demo");
    const wrongMethod = await fetch(`${origin}/api/advice`);
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.get("allow"), "POST");
    const missing = await fetch(`${origin}/api/unknown`);
    assert.equal(missing.status, 404);
    const missingAsset = await fetch(`${origin}/missing-asset.js`);
    assert.equal(missingAsset.status, 404);
    const wrongStaticMethod = await fetch(`${origin}/styles.css`, { method: "POST" });
    assert.equal(wrongStaticMethod.status, 405);
    assert.equal(wrongStaticMethod.headers.get("allow"), "GET, HEAD");
  });
});

test("HTTP routes reject traversal, malformed encoding, and oversized requests", async () => {
  await withServer({ apiKey: "" }, async (origin) => {
    const traversal = await fetch(`${origin}/%2e%2e%2fserver.mjs`);
    assert.equal(traversal.status, 403);
    const malformedPath = await fetch(`${origin}/%`);
    assert.equal(malformedPath.status, 400);
    const oversized = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: `{"question":"${"x".repeat(12_100)}"}`
    });
    assert.equal(oversized.status, 413);
  });
});

test("advice route applies a per-client request limit", async () => {
  await withServer({ apiKey: "", rateLimit: { maxRequests: 1, windowMs: 60_000 } }, async (origin) => {
    const options = { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.25" }, body: JSON.stringify({ question: "Hi" }) };
    assert.equal((await fetch(`${origin}/api/advice`, options)).status, 200);
    const limited = await fetch(`${origin}/api/advice`, {
      ...options,
      headers: { ...options.headers, "x-forwarded-for": "198.51.100.10" }
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("retry-after"), "60");
  });
});

test("rate limits expire at the configured boundary and invalid configuration is rejected", async () => {
  let currentTime = 10_000;
  assert.throws(() => createServer({ rateLimit: { maxRequests: 0, windowMs: 60_000 } }), RangeError);
  assert.throws(() => createServer({ rateLimit: { maxRequests: 1, windowMs: 100 } }), RangeError);
  await withServer({ rateLimit: { maxRequests: 1, windowMs: 1_000 }, now: () => currentTime }, async (origin) => {
    const options = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "Hi" }) };
    assert.equal((await fetch(`${origin}/api/advice`, options)).status, 200);
    assert.equal((await fetch(`${origin}/api/advice`, options)).status, 429);
    currentTime += 999;
    assert.equal((await fetch(`${origin}/api/advice`, options)).status, 429);
    currentTime += 1;
    assert.equal((await fetch(`${origin}/api/advice`, options)).status, 200);
  });
});

test("AI provider errors stay generic and successful output is reduced to text", async () => {
  let capturedRequest;
  await withServer({
    apiKey: "server-only-test-key",
    fetchImpl: async (url, options) => {
      capturedRequest = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ output_text: "Keep strenuous plans flexible." }), { status: 200 });
    }
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Should I go for a run?", city: "Delhi", air: { aqi: 75, scale: "U.S. AQI" } })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { mode: "ai", answer: "Keep strenuous plans flexible." });
    assert.equal(capturedRequest.url, "https://api.openai.com/v1/responses");
    assert.equal(capturedRequest.options.headers.Authorization, "Bearer server-only-test-key");
    assert.equal(capturedRequest.body.store, false);
    assert.equal(capturedRequest.body.max_output_tokens, 500);
    assert.match(capturedRequest.body.instructions, /untrusted data/);
  });

  await withServer({
    apiKey: "server-only-test-key",
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: "private provider detail" } }), { status: 429 })
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Hi" })
    });
    const body = await response.json();
    assert.equal(response.status, 502);
    assert.match(body.error, /temporarily unavailable/);
    assert.doesNotMatch(JSON.stringify(body), /private provider detail|server-only-test-key/);
  });

  await withServer({
    apiKey: "server-only-test-key",
    fetchImpl: async () => new Response(JSON.stringify({ output_text: "x".repeat(65_000) }), { status: 200 })
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Hi" })
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /temporarily unavailable/);
  });

  let providerCalled = false;
  await withServer({
    apiKey: "server-only-test-key",
    fetchImpl: async () => { providerCalled = true; return new Response(JSON.stringify({ output_text: "unexpected" }), { status: 200 }); }
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "q".repeat(801) })
    });
    assert.equal(response.status, 400);
    assert.equal(providerCalled, false);
  });

  await withServer({
    apiKey: "server-only-test-key",
    providerTimeoutMs: 20,
    fetchImpl: async (_url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Hi" })
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /temporarily unavailable/);
  });

  await withServer({
    apiKey: "server-only-test-key",
    fetchImpl: async () => new Response("not json", { status: 200 })
  }, async (origin) => {
    const response = await fetch(`${origin}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Hi" })
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /temporarily unavailable/);
  });
});
