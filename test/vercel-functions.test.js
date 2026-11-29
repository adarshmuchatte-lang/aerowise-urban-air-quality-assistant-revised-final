import test from "node:test";
import assert from "node:assert/strict";
import { GET as health } from "../api/health.mjs";
import { POST as advice } from "../api/advice.mjs";

test("Vercel health function returns a no-store health document", async () => {
  const response = await health(new Request("https://example.test/api/health"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true, aiEnabled: Boolean(process.env.OPENAI_API_KEY) });
});

test("Vercel advice function rejects non-JSON requests", async () => {
  const response = await advice(new Request("https://example.test/api/advice", {
    method: "POST",
    headers: { "content-type": "text/plain", "x-forwarded-for": "198.51.100.20" },
    body: "hello"
  }));
  assert.equal(response.status, 415);
  assert.deepEqual(await response.json(), { mode: "error", error: "Send a JSON request body." });
});

test("Vercel advice function gives local demo guidance when no API key is configured", async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const response = await advice(new Request("https://example.test/api/advice", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.41" },
      body: JSON.stringify({ question: "How should I plan my walk?", city: "Vellore" })
    }));
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.mode, "demo");
    assert.equal(typeof payload.answer, "string");
  } finally {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  }
});
