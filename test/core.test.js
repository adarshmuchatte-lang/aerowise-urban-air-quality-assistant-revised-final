import test from "node:test";
import assert from "node:assert/strict";
import {
  aqiInfo,
  calculateTripImpact,
  createBoundedCache,
  forecastWindow,
  numeric,
  normalizePreferences,
  readPreferences,
  writePreferences
} from "../public/air-core.mjs";

test("numeric rejects absent and malformed readings", () => {
  assert.equal(numeric(null), null);
  assert.equal(numeric(undefined), null);
  assert.equal(numeric("  "), null);
  assert.equal(numeric("not a reading"), null);
  assert.equal(numeric("42.5"), 42.5);
});

test("AQI classifications preserve scale-specific breakpoints", () => {
  assert.equal(aqiInfo(50, "U.S. AQI").label, "Good");
  assert.equal(aqiInfo(51, "U.S. AQI").label, "Moderate");
  assert.equal(aqiInfo(100, "U.S. AQI").label, "Moderate");
  assert.equal(aqiInfo(101, "U.S. AQI").label, "Sensitive groups");
  assert.equal(aqiInfo(150, "U.S. AQI").label, "Sensitive groups");
  assert.equal(aqiInfo(151, "U.S. AQI").label, "Unhealthy");
  assert.equal(aqiInfo(200, "U.S. AQI").label, "Unhealthy");
  assert.equal(aqiInfo(201, "U.S. AQI").label, "Very unhealthy");
  assert.equal(aqiInfo(300, "U.S. AQI").label, "Very unhealthy");
  assert.equal(aqiInfo(301, "U.S. AQI").label, "Hazardous");
  assert.equal(aqiInfo(20, "European AQI").label, "Fair");
  assert.equal(aqiInfo(40, "European AQI").label, "Moderate");
  assert.equal(aqiInfo(60, "European AQI").label, "Poor");
  assert.equal(aqiInfo(80, "European AQI").label, "Very poor");
  assert.equal(aqiInfo(null, "U.S. AQI").label, "No reading");
});

test("forecast window aligns to current time and ignores invalid or missing values", () => {
  const air = {
    current: { time: "2026-11-26T10:30" },
    hourly: {
      time: ["2026-11-26T09:00", "2026-11-26T10:00", "2026-11-26T11:00", "2026-11-26T12:00", "2026-11-26T13:00<script>"],
      us_aqi: [80, 70, null, 50, 10]
    }
  };
  assert.deepEqual(forecastWindow(air), [{ time: "2026-11-26T12:00", value: 50 }]);
});

test("forecast window handles missing arrays, mismatched lengths, and expired windows", () => {
  assert.deepEqual(forecastWindow(null), []);
  assert.deepEqual(forecastWindow({ current: {}, hourly: { time: ["2026-11-26T08:00"] } }), []);
  assert.deepEqual(forecastWindow({ current: { time: "2026-11-26T15:00" }, hourly: { time: ["2026-11-26T08:00"], us_aqi: [50] } }), []);
  assert.deepEqual(forecastWindow({ current: {}, hourly: { time: ["2026-11-26T08:00", "2026-11-26T09:00"], us_aqi: [30] } }), [{ time: "2026-11-26T08:00", value: 30 }]);
});

test("forecast window keeps the API location's local wall-clock time across midnight", () => {
  const air = {
    timezone: "Asia/Kolkata",
    timezone_abbreviation: "IST",
    current: { time: "2026-11-27T23:30" },
    hourly: {
      time: ["2026-11-27T23:00", "2026-11-28T00:00", "2026-11-28T01:00"],
      us_aqi: [80, 75, 70]
    }
  };
  assert.deepEqual(forecastWindow(air), [
    { time: "2026-11-28T00:00", value: 75 },
    { time: "2026-11-28T01:00", value: 70 }
  ]);
});

test("commute impact uses bounded illustrative factors and validates input", () => {
  assert.deepEqual(calculateTripImpact({ distance: 8, before: "solo-car", after: "transit", frequency: 5 }), {
    difference: 3.48, rounded: "3.48", positive: true, same: false, distance: 8, frequency: 5
  });
  assert.equal(calculateTripImpact({ distance: 8, before: "bicycle", after: "walk", frequency: 1 }).same, true);
  assert.equal(calculateTripImpact({ distance: 8, before: "bicycle", after: "walk", frequency: 1 }).positive, false);
  assert.equal(calculateTripImpact({ distance: 8, before: "solo-car", after: "solo-car", frequency: 1 }).same, true);
  assert.throws(() => calculateTripImpact({ distance: 0, before: "solo-car", after: "walk", frequency: 1 }), RangeError);
  assert.throws(() => calculateTripImpact({ distance: 2, before: "teleport", after: "walk", frequency: 1 }), TypeError);
});

test("preferences persistence tolerates invalid saved values and unavailable storage", () => {
  const values = new Map([["aerowise-preferences", JSON.stringify({ household: "unknown", routine: "school or campus commute", hasPurifier: "yes" })]]);
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };
  assert.deepEqual(readPreferences(storage), { household: "general household", routine: "school or campus commute", hasPurifier: false });
  assert.equal(writePreferences({ household: "household with children", routine: "mostly walking or cycling", hasPurifier: true }, storage), true);
  assert.deepEqual(readPreferences(storage), { household: "household with children", routine: "mostly walking or cycling", hasPurifier: true });
  assert.deepEqual(normalizePreferences(null), { household: "general household", routine: "mixed routine", hasPurifier: false });
  assert.equal(readPreferences({ getItem() { throw new Error("blocked"); } }).household, "general household");
  assert.equal(writePreferences({}, { setItem() { throw new Error("blocked"); } }), false);
});

test("bounded cache expires entries and evicts the least recently used item", () => {
  let now = 1_000;
  const cache = createBoundedCache({ maxEntries: 2, ttlMs: 100, now: () => now });
  cache.set("a", 1);
  cache.set("b", 2);
  assert.equal(cache.get("a"), 1);
  cache.set("c", 3);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.size, 2);
  now += 101;
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.get("c"), undefined);
});
