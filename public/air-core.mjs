export function numeric(value) {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function aqiInfo(value, scale = "U.S. AQI") {
  if (!Number.isFinite(value) || value < 0) return { label: "No reading", level: "unknown", guidance: "A current modeled reading is not available." };
  if (scale === "European AQI") {
    if (value < 20) return { label: "Good", level: "good", guidance: "Conditions look clearer. Keep your usual comfortable routine." };
    if (value < 40) return { label: "Fair", level: "good", guidance: "Conditions look fair. A little timing can make outdoor plans easier." };
    if (value < 60) return { label: "Moderate", level: "moderate", guidance: "Consider pacing longer outdoor activity and check the hourly trend." };
    if (value < 80) return { label: "Poor", level: "poor", guidance: "Consider moving strenuous outdoor plans to a cleaner hour." };
    return { label: "Very poor", level: "poor", guidance: "Keep outdoor plans flexible and follow local public-health guidance." };
  }
  if (value <= 50) return { label: "Good", level: "good", guidance: "Conditions look clearer. Keep your usual comfortable routine." };
  if (value <= 100) return { label: "Moderate", level: "moderate", guidance: "A little timing can make outdoor plans more comfortable." };
  if (value <= 150) return { label: "Sensitive groups", level: "moderate", guidance: "Consider moving strenuous outdoor plans to a cleaner hour." };
  if (value <= 200) return { label: "Unhealthy", level: "poor", guidance: "Keep outdoor plans flexible and check local guidance." };
  return { label: value <= 300 ? "Very unhealthy" : "Hazardous", level: "poor", guidance: "Limit strenuous outdoor plans and follow local public-health guidance." };
}

export function forecastWindow(air, scaleKey = "us_aqi", limit = 12) {
  const times = Array.isArray(air?.hourly?.time) ? air.hourly.time : [];
  const values = Array.isArray(air?.hourly?.[scaleKey]) ? air.hourly[scaleKey] : [];
  if (!times.length || !values.length) return [];
  const currentTime = typeof air?.current?.time === "string" ? air.current.time : "";
  const start = currentTime ? times.findIndex((time) => typeof time === "string" && time >= currentTime) : 0;
  if (start < 0) return [];
  const count = Math.max(0, Math.min(48, Math.floor(Number(limit) || 0)));
  const points = [];
  for (let index = start; index < Math.min(times.length, values.length, start + count); index++) {
    const time = times[index];
    const value = numeric(values[index]);
    if (typeof time === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time) && value !== null && value >= 0) {
      points.push({ time: time.slice(0, 16), value });
    }
  }
  return points;
}

const preferenceOptions = {
  household: new Set([
    "general household",
    "household with children",
    "household with an older adult",
    "household with someone sensitive to air quality"
  ]),
  routine: new Set([
    "mixed routine",
    "school or campus commute",
    "office commute by car",
    "mostly walking or cycling",
    "mostly indoors at home"
  ])
};

export function normalizePreferences(value) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    household: preferenceOptions.household.has(input.household) ? input.household : "general household",
    routine: preferenceOptions.routine.has(input.routine) ? input.routine : "mixed routine",
    hasPurifier: input.hasPurifier === true
  };
}

export function readPreferences(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    return normalizePreferences(JSON.parse(target.getItem("aerowise-preferences") || "null"));
  } catch {
    return normalizePreferences(null);
  }
}

export function writePreferences(value, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target.setItem("aerowise-preferences", JSON.stringify(normalizePreferences(value)));
    return true;
  } catch {
    return false;
  }
}

export const EMISSIONS_FACTORS = Object.freeze({ "solo-car": 0.192, carpool: 0.096, transit: 0.105, bicycle: 0, walk: 0 });

export function calculateTripImpact({ distance, before, after, frequency }) {
  const km = numeric(distance);
  const trips = numeric(frequency);
  if (km === null || km < 0.1 || km > 1000) throw new RangeError("Distance must be between 0.1 and 1,000 km.");
  if (trips === null || !Number.isInteger(trips) || trips < 1 || trips > 10) throw new RangeError("Trip frequency must be a whole number between 1 and 10.");
  if (!Object.hasOwn(EMISSIONS_FACTORS, before) || !Object.hasOwn(EMISSIONS_FACTORS, after)) throw new TypeError("Choose a supported travel mode.");
  const difference = Number(((EMISSIONS_FACTORS[before] - EMISSIONS_FACTORS[after]) * km * trips).toFixed(4));
  return {
    difference,
    rounded: Math.abs(difference).toFixed(2),
    positive: difference > 0,
    same: EMISSIONS_FACTORS[before] === EMISSIONS_FACTORS[after],
    distance: km,
    frequency: trips
  };
}

export function createBoundedCache({ maxEntries = 20, ttlMs = 300_000, now = Date.now } = {}) {
  const entries = new Map();
  const capacity = Math.max(1, Math.floor(maxEntries));
  const ttl = Math.max(1, Number(ttlMs));
  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= now()) {
        entries.delete(key);
        return undefined;
      }
      entries.delete(key);
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, { value, expiresAt: now() + ttl });
      while (entries.size > capacity) entries.delete(entries.keys().next().value);
    },
    get size() { return entries.size; },
    clear() { entries.clear(); }
  };
}
