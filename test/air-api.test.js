import test from "node:test";
import assert from "node:assert/strict";
import { createAirApi } from "../public/air-api.mjs";

const city = { name: "New Delhi", latitude: 28.6139, longitude: 77.209 };
const forecast = {
  current: { time: "2026-11-27T10:00" },
  hourly: { time: ["2026-11-27T10:00"], us_aqi: [72] },
  timezone: "Asia/Kolkata",
  timezone_abbreviation: "IST",
  utc_offset_seconds: 19_800
};

function jsonResponse(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json", ...headers }
  });
}

test("forecast API validates coordinates, forwards cancellation, and caches by location", async () => {
  const calls = [];
  const api = createAirApi({
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return jsonResponse(forecast);
    }
  });
  const controller = new AbortController();
  const first = await api.fetchForecast(city, { signal: controller.signal });
  const second = await api.fetchForecast(city);

  assert.equal(first.isDemo, false);
  assert.equal(first.isCached, false);
  assert.equal(second.isCached, true);
  assert.equal(second.timezone, "Asia/Kolkata");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.signal, controller.signal);
  assert.equal(calls[0].url.searchParams.get("timezone"), "auto");
  assert.equal(calls[0].url.searchParams.get("latitude"), "28.6139");
  await assert.rejects(api.fetchForecast({ ...city, latitude: 91 }), RangeError);
});

test("forecast API rejects incomplete, malformed, and oversized upstream data", async () => {
  let response = jsonResponse({ current: {}, hourly: [] });
  const api = createAirApi({ fetchImpl: async () => response });
  await assert.rejects(api.fetchForecast(city), /Forecast is incomplete/);

  response = new Response("not json", { status: 200 });
  await assert.rejects(api.fetchForecast({ ...city, longitude: 77.21 }), SyntaxError);

  response = new Response("{}", { status: 200, headers: { "content-length": "250001" } });
  await assert.rejects(api.fetchForecast({ ...city, longitude: 77.22 }), /too large/);
});

test("geocoder filters invalid coordinates and caches normalized queries", async () => {
  let calls = 0;
  let forwardedSignal;
  const api = createAirApi({
    fetchImpl: async (url, options) => {
      calls += 1;
      forwardedSignal = options.signal;
      assert.match(url, /name=New\+Delhi/);
      return jsonResponse({ results: [
        { name: " New Delhi ", admin1: "Delhi", country: "India", latitude: "28.6139", longitude: "77.209" },
        { name: "Invalid", latitude: 95, longitude: 20 },
        { latitude: 20, longitude: 20 }
      ] });
    }
  });
  const controller = new AbortController();
  const results = await api.searchLocations("New Delhi", { signal: controller.signal });
  const cached = await api.searchLocations(" new delhi ");

  assert.equal(forwardedSignal, controller.signal);
  assert.deepEqual(results, [{ name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209 }]);
  assert.deepEqual(cached, results);
  assert.equal(calls, 1);
  await assert.rejects(api.searchLocations("x"), RangeError);
  await assert.rejects(api.searchLocations("x".repeat(121)), RangeError);
});

test("assistant API bounds its response and reports HTTP errors", async () => {
  let captured;
  const api = createAirApi({
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return jsonResponse({ mode: "demo", answer: "Local guidance is ready." });
    }
  });
  const controller = new AbortController();
  const result = await api.requestAdvice({ question: "What should I do?" }, { signal: controller.signal });
  assert.deepEqual(result, { mode: "demo", answer: "Local guidance is ready." });
  assert.equal(captured.url, "/api/advice");
  assert.equal(captured.options.signal, controller.signal);
  assert.deepEqual(JSON.parse(captured.options.body), { question: "What should I do?" });

  const oversized = createAirApi({
    fetchImpl: async () => new Response("{}", { status: 200, headers: { "content-length": "8001" } })
  });
  await assert.rejects(oversized.requestAdvice({}), /too large/);

  const failed = createAirApi({ fetchImpl: async () => jsonResponse({ error: "try later" }, 503) });
  await assert.rejects(failed.requestAdvice({}), /try later/);
  const invalid = createAirApi({ fetchImpl: async () => jsonResponse({ mode: "other", answer: "not trusted" }) });
  await assert.rejects(invalid.requestAdvice({}), /response is invalid/);
});
