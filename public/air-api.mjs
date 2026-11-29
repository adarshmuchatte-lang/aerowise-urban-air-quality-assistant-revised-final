import { createBoundedCache, numeric } from "./air-core.mjs";

const FORECAST_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const MAX_FORECAST_BYTES = 250_000;
const MAX_GEOCODING_BYTES = 100_000;
const MAX_ADVICE_BYTES = 8_000;

async function readJsonResponse(response, maxBytes) {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error("The service response is too large.");
  }
  const reader = response.body?.getReader?.();
  if (!reader) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("The service response is too large.");
    return JSON.parse(text);
  }
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("The service response is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function coordinate(value, min, max) {
  const parsed = numeric(value);
  if (parsed === null || parsed < min || parsed > max) throw new RangeError("Choose a location with valid coordinates.");
  return parsed;
}

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeLocation(value) {
  if (!isRecord(value) || typeof value.name !== "string") return null;
  const name = value.name.trim().slice(0, 120);
  const latitude = coordinate(value.latitude, -90, 90);
  const longitude = coordinate(value.longitude, -180, 180);
  if (!name) return null;
  return {
    name,
    admin1: typeof value.admin1 === "string" ? value.admin1.trim().slice(0, 120) : "",
    country: typeof value.country === "string" ? value.country.trim().slice(0, 120) : "",
    latitude,
    longitude
  };
}

export function createAirApi({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const forecastCache = createBoundedCache({ maxEntries: 16, ttlMs: 5 * 60_000, now });
  const geocodingCache = createBoundedCache({ maxEntries: 24, ttlMs: 15 * 60_000, now });

  async function fetchForecast(city, { signal } = {}) {
    const latitude = coordinate(city?.latitude, -90, 90);
    const longitude = coordinate(city?.longitude, -180, 180);
    const key = `${latitude},${longitude}`;
    const cached = forecastCache.get(key);
    if (cached) return { ...cached, isCached: true };

    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide",
      hourly: "us_aqi,european_aqi,pm2_5",
      forecast_days: "2",
      timezone: "auto"
    });
    const response = await fetchImpl(`${FORECAST_URL}?${params}`, { signal });
    if (!response.ok) throw new Error("Forecast service did not respond.");
    const data = await readJsonResponse(response, MAX_FORECAST_BYTES);
    if (!isRecord(data) || !isRecord(data.current) || !isRecord(data.hourly)) {
      throw new Error("Forecast is incomplete.");
    }
    const result = { ...data, isDemo: false, isCached: false };
    forecastCache.set(key, result);
    return result;
  }

  async function searchLocations(query, { signal } = {}) {
    if (typeof query !== "string") throw new TypeError("Enter a city name.");
    const cleaned = query.trim();
    if (cleaned.length < 2 || cleaned.length > 120) throw new RangeError("Enter a city name between 2 and 120 characters.");
    const key = cleaned.toLowerCase();
    const cached = geocodingCache.get(key);
    if (cached) return cached;

    const params = new URLSearchParams({ name: cleaned, count: "5", language: "en", format: "json" });
    const response = await fetchImpl(`${GEOCODING_URL}?${params}`, { signal });
    if (!response.ok) throw new Error("Location search is unavailable.");
    const body = await readJsonResponse(response, MAX_GEOCODING_BYTES);
    const results = [];
    for (const candidate of Array.isArray(body?.results) ? body.results : []) {
      try {
        const location = normalizeLocation(candidate);
        if (location) results.push(location);
      } catch { /* Skip malformed coordinates from the geocoder. */ }
      if (results.length === 5) break;
    }
    geocodingCache.set(key, results);
    return results;
  }

  async function requestAdvice(payload, { signal } = {}) {
    const response = await fetchImpl("/api/advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal
    });
    const result = await readJsonResponse(response, MAX_ADVICE_BYTES);
    if (!response.ok) throw new Error(typeof result?.error === "string" ? result.error : "Assistant service is unavailable.");
    if (!isRecord(result) || !["ai", "demo"].includes(result.mode) || (result.mode === "ai" && typeof result.answer !== "string")) {
      throw new Error("Assistant response is invalid.");
    }
    return result;
  }

  return { fetchForecast, searchLocations, requestAdvice };
}
