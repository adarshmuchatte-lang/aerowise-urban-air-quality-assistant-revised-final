import { aqiInfo, calculateTripImpact as calculateImpactValue, forecastWindow as getForecastWindow, numeric, readPreferences, writePreferences } from "./air-core.mjs";
import { createAirApi } from "./air-api.mjs";

const $ = (selector) => document.querySelector(selector);
const state = {
  city: { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209 },
  air: null,
  preferences: { household: "general household", routine: "mixed routine", hasPurifier: false },
  plannedSwap: false,
  expandedTips: false,
  ventOpen: false,
  toastTimer: null,
  forecastController: null,
  locationController: null,
  forecastRequestId: 0,
  locationRequestId: 0,
  activeLocationIndex: -1,
  preferencesReturnFocus: null,
  chartPoints: [],
  completedActions: new Set(),
  scrollProgressFrame: null
};
const actionOptions = new Set(["timing", "indoor", "trip"]);
const airApi = createAirApi();

const demoAir = () => {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const time = (offset) => {
    const date = new Date(now.getTime() + offset * 60 * 60 * 1000);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:00`;
  };
  const aqi = Array.from({ length: 48 }, (_, index) => Math.round(142 + 25 * Math.sin((index - 3) / 5) + 16 * Math.sin(index / 2.7)));
  const pm = aqi.map((value, index) => Math.max(12, Math.round(value * 0.38 + 9 * Math.sin(index / 4))));
  const times = Array.from({ length: 48 }, (_, index) => time(index));
  const hour = now.getHours();
  return {
    current: { time: time(0), us_aqi: aqi[0], european_aqi: Math.max(0, Math.round(aqi[0] * 0.48)), pm2_5: pm[0], pm10: pm[0] * 1.7, nitrogen_dioxide: 32, ozone: 25, carbon_monoxide: 280, sulphur_dioxide: 8 },
    hourly: { time: times, us_aqi: aqi, european_aqi: aqi.map((value) => Math.max(0, Math.round(value * 0.48))), pm2_5: pm },
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Local",
    isDemo: true,
    demoHour: hour
  };
};

function formatHour(hourText) {
  const match = typeof hourText === "string" && hourText.match(/^(\d{1,2}):([0-5]\d)$/);
  if (!match) return "—";
  const hour = Number(match[1]);
  if (hour > 23) return "—";
  const suffix = hour >= 12 ? "pm" : "am";
  const display = hour % 12 || 12;
  return `${display} ${suffix}`;
}

function currentAir() {
  return state.air?.current || {};
}

function nonnegative(value) {
  const parsed = numeric(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

function selectedScale() {
  const current = currentAir();
  if (nonnegative(current.us_aqi) !== null) return { key: "us_aqi", name: "U.S. AQI", value: nonnegative(current.us_aqi) };
  if (nonnegative(current.european_aqi) !== null) return { key: "european_aqi", name: "European AQI", value: nonnegative(current.european_aqi) };
  return { key: "us_aqi", name: "AQI", value: null };
}

function forecastWindow() { return getForecastWindow(state.air, selectedScale().key); }

function statusText() {
  const level = aqiInfo(selectedScale().value, selectedScale().name).level;
  const pm = nonnegative(currentAir().pm2_5);
  if (level === "poor" || (pm !== null && pm >= 35)) return "Take it gently outdoors";
  if (level === "moderate" || (pm !== null && pm >= 12)) return "A little timing helps";
  return "A clearer-air kind of day";
}

function setAirCopy(points = forecastWindow()) {
  const scale = selectedScale();
  const info = aqiInfo(scale.value, scale.name);
  const badge = $("#aqi-badge");
  badge.classList.toggle("moderate", info.level === "moderate");
  badge.classList.toggle("poor", info.level === "poor");
  const roundedAqi = scale.value === null ? null : Math.round(scale.value);
  $("#aqi-value").textContent = roundedAqi === null ? "—" : roundedAqi;
  $("#aqi-scale").textContent = scale.name;
  $("#chart-legend-label").textContent = scale.name;
  $("#air-headline").textContent = statusText();
  $("#air-summary").textContent = `${info.guidance} ${state.air?.isDemo ? "Showing clearly labeled demo values." : "Based on the latest modeled forecast."}`;
  const pm = nonnegative(currentAir().pm2_5);
  const pm10 = nonnegative(currentAir().pm10);
  const no2 = nonnegative(currentAir().nitrogen_dioxide);
  const ozone = nonnegative(currentAir().ozone);
  $("#pm-value").textContent = pm === null ? "—" : Math.round(pm);
  $("#pm10-value").textContent = pm10 === null ? "—" : Math.round(pm10);
  $("#ozone-value").textContent = ozone === null ? "—" : Math.round(ozone);
  $("#no2-value").textContent = no2 === null ? "—" : Math.round(no2);

  let best = null;
  for (const point of points) if (!best || point.value < best.value) best = point;
  const bestHour = best?.time?.split("T")[1]?.slice(0, 5);
  $("#clean-window").textContent = bestHour ? formatHour(bestHour) : "Not available";
  $("#day-guidance").textContent = best ? (info.level === "poor" ? "Pick a calmer outdoor window." : "Keep your day flexible.") : "A plan is taking shape.";
  $("#day-guidance-copy").textContent = best
    ? `The forecast is lower around ${formatHour(bestHour)}. If you can, line up a walk or errand then.`
    : "Your recommendations will use the local forecast and the routine you choose.";
  const modelTime = typeof currentAir().time === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(currentAir().time)
    ? `${currentAir().time.slice(11, 16)}${state.air?.utc_offset_seconds !== undefined ? ` ${state.air.timezone_abbreviation || "local model time"}` : ""}`
    : "time unavailable";
  const updated = state.air?.isDemo ? "DEMO SIGNAL" : `MODEL TIME ${modelTime.toUpperCase()}`;
  $("#chart-updated").textContent = state.air?.isDemo ? "Demo forecast" : `Model time ${modelTime}`;
  $("#chart-data-note").textContent = state.air?.isDemo ? "DEMO DATA / EXAMPLE ONLY" : "OPEN-METEO / AIR QUALITY";
  $("#data-status-text").textContent = state.air?.isDemo ? "Demo forecast · live data unavailable" : state.air?.isCached ? "Recent modeled forecast" : "Current modeled forecast";
  $("#forecast-state").textContent = state.air?.isDemo ? "DEMO MODE" : "MODEL UPDATED";
  $(".data-status").classList.toggle("offline", Boolean(state.air?.isDemo));

  const track = $("#hero-aqi-track");
  const percent = scale.value === null ? 0 : Math.max(2, Math.min(100, scale.value / 300 * 100));
  track.style.width = `${percent}%`;
  $("#hero-aqi-value").textContent = roundedAqi === null ? "—" : roundedAqi;
  $("#hero-aqi-scale").textContent = scale.name.toUpperCase();
  $("#hero-aqi-status").textContent = (state.air?.isDemo ? "DEMO / " : "MODEL / ") + info.label.toUpperCase();
  $("#hero-pm-value").textContent = pm === null ? "—" : Math.round(pm);
  $("#hero-update").textContent = updated;
  const lat = Number(state.city.latitude);
  const lon = Number(state.city.longitude);
  $("#hero-lat").textContent = Number.isFinite(lat) ? `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}` : "—";
  $("#hero-lon").textContent = Number.isFinite(lon) ? `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}` : "—";
  const cityLabel = `${state.city.name}${state.city.country ? ` / ${state.city.country}` : ""}`.toUpperCase();
  $("#hero-city").textContent = cityLabel;
  $("#forecast-city-title").textContent = cityLabel;
  $("#forecast-best-label").textContent = best && bestHour ? `${formatHour(bestHour)} · INDEX ${Math.round(best.value)}` : "No forecast window available";
  document.documentElement.style.setProperty("--aqi-progress", `${Math.min(100, Math.max(3, (scale.value ?? 0) / 300 * 100))}%`);
  document.documentElement.dataset.airLevel = info.level;
  window.aerowiseSceneSetAirLevel?.(info.level);
}
function showChartPoint(hit) {
  const chart = $("#forecast-chart");
  const tooltip = $("#chart-tooltip");
  const index = Number(hit?.dataset?.index);
  const point = state.chartPoints[index];
  if (!point || !tooltip) return;
  const hour = formatHour(point.time?.split("T")[1]?.slice(0, 5));
  tooltip.textContent = `${hour}  ·  ${Math.round(point.value)} ${selectedScale().name}`;
  tooltip.hidden = false;
  const rect = chart.getBoundingClientRect();
  const x = Number(hit.getAttribute("cx"));
  const y = Number(hit.getAttribute("cy"));
  tooltip.style.left = `${Math.max(40, Math.min(rect.width - 40, rect.width * x / 900))}px`;
  tooltip.style.top = `${Math.max(2, rect.height * y / 190 - 30)}px`;
}

function bindChartInteractions() {
  const chart = $("#forecast-chart");
  const tooltip = $("#chart-tooltip");
  chart.addEventListener("pointerover", (event) => {
    const hit = event.target.closest?.(".chart-hit");
    if (hit) showChartPoint(hit);
  });
  chart.addEventListener("focusin", (event) => {
    const hit = event.target.closest?.(".chart-hit");
    if (hit) showChartPoint(hit);
  });
  chart.addEventListener("click", (event) => {
    const hit = event.target.closest?.(".chart-hit");
    if (hit) showChartPoint(hit);
  });
  chart.addEventListener("keydown", (event) => {
    const hit = event.target.closest?.(".chart-hit");
    if (hit && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      showChartPoint(hit);
    }
  });
  chart.addEventListener("pointerleave", () => { tooltip.hidden = true; });
  chart.addEventListener("focusout", (event) => {
    if (!event.relatedTarget?.classList?.contains("chart-hit")) tooltip.hidden = true;
  });
}

function drawChart(points = forecastWindow()) {
  const chart = $("#forecast-chart");
  const ticks = $("#chart-ticks");
  const tooltip = $("#chart-tooltip");
  state.chartPoints = points;
  chart.setAttribute("aria-label", points.length
    ? `Interactive ${selectedScale().name} forecast. ${points.map((point) => `${formatHour(point.time.split("T")[1]?.slice(0, 5))}: ${Math.round(point.value)}`).join("; ")}. Focus an hourly point for details.`
    : "Hourly air quality forecast is unavailable. Use the current reading above and try refreshing later.");
  const width = 900;
  const top = 12;
  const bottom = 174;
  const left = 4;
  const right = 896;
  if (!points.length) {
    chart.innerHTML = `<text x="450" y="90" text-anchor="middle" fill="#7595a8" font-size="12">Hourly forecast isn't available for this location.</text>`;
    ticks.innerHTML = "<span>Now</span><span>—</span><span>—</span><span>—</span><span>—</span><span>—</span>";
    tooltip.hidden = true;
    return;
  }
  const min = Math.min(...points.map((point) => point.value));
  const max = Math.max(...points.map((point) => point.value));
  const range = Math.max(max - min, 18);
  const low = Math.max(0, min - range * .24);
  const high = max + range * .27;
  const xAt = (index) => left + (right - left) * index / Math.max(1, points.length - 1);
  const yAt = (value) => bottom - (value - low) / (high - low) * (bottom - top);
  const coords = points.map((point, index) => [xAt(index), yAt(point.value)]);
  const line = coords.map((point, index) => `${index ? "L" : "M"}${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(" ");
  const area = `${line} L ${right},${bottom} L ${left},${bottom} Z`;
  const grid = [0, 1, 2].map((step) => {
    const y = top + (bottom - top) * step / 2;
    return `<line class="chart-grid-line" x1="${left}" y1="${y}" x2="${right}" y2="${y}"/>`;
  }).join("");
  const dots = coords.filter((_, index) => index % 2 === 0 || index === coords.length - 1).map(([x, y]) => `<circle class="chart-point" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4"/>`).join("");
  const hitTargets = coords.map(([x, y], index) => `<circle class="chart-hit" data-index="${index}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" tabindex="0" role="button" aria-label="${formatHour(points[index]?.time?.split("T")[1]?.slice(0, 5))}, ${Math.round(points[index].value)} ${selectedScale().name}"><title>${formatHour(points[index]?.time?.split("T")[1]?.slice(0, 5))}: ${Math.round(points[index].value)} ${selectedScale().name}</title></circle>`).join("");
  chart.innerHTML = `<defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#66e7ff" stop-opacity=".22"/><stop offset="100%" stop-color="#66e7ff" stop-opacity=".005"/></linearGradient></defs>${grid}<path class="chart-area" d="${area}"/><path class="chart-line" d="${line}"/>${dots}${hitTargets}`;
  const tickCount = 6;
  const tickIndexes = Array.from({ length: tickCount }, (_, index) => Math.round((points.length - 1) * index / (tickCount - 1)));
  ticks.innerHTML = tickIndexes.map((index, position) => `<span>${position === 0 ? "Now" : formatHour(points[index]?.time?.split("T")[1]?.slice(0, 5))}</span>`).join("");
}
function recommendations(points = forecastWindow()) {
  const scale = selectedScale();
  const info = aqiInfo(scale.value, scale.name);
  const best = points.reduce((lowest, point) => !lowest || point.value < lowest.value ? point : lowest, null);
  const windowLabel = best?.time ? formatHour(best.time.split("T")[1]?.slice(0, 5)) : "a lower-forecast hour";
  const high = info.level === "poor" || (nonnegative(currentAir().pm2_5) || 0) >= 35;
  const child = state.preferences.household.includes("children");
  const routine = state.preferences.routine;
  const walkCopy = best
    ? `The hourly forecast is lower around ${windowLabel}. If your schedule allows, move a walk or errand closer to that window.`
    : "Check the hourly trend before choosing a time for a longer outdoor plan.";
  const homeCopy = state.preferences.hasPurifier
    ? "Run your HEPA purifier in the room you use most, following its filter and room-size guidance."
    : "Keep one comfortable room free of indoor smoke; use a fan or purifier only as directed and safe for your space.";
  let commuteTitle = "Try a shared ride or transit";
  let commuteCopy = "A simple option to compare for your next short trip.";
  if (routine.includes("walking")) { commuteTitle = "Keep the active trip comfortable"; commuteCopy = high ? `Try the lower-forecast window near ${windowLabel} for a walk or cycle, if practical.` : "Choose a calmer street when it fits your route."; }
  if (routine.includes("school")) { commuteTitle = "Make the school run smoother"; commuteCopy = "If practical, share a ride or combine the drop-off with another errand."; }
  if (routine.includes("office")) { commuteTitle = "Try one commute without the solo drive"; commuteCopy = "Compare transit, carpooling, or a mixed route for one trip this week."; }
  if (routine.includes("indoors")) { commuteTitle = "Make nearby errands count"; commuteCopy = "Combine a couple of short errands into one outing when it suits your day."; }

  const cards = [
    { tone: "mint", icon: "i-sun", title: high ? "Shift the outdoor plan" : "Keep an eye on the cleaner hour", copy: walkCopy, tag: "TIMING", impact: "Line up one outdoor plan with the forecast" },
    { tone: "peach", icon: "i-home", title: child ? "Set up a calm indoor spot" : "Give one room a fresh start", copy: homeCopy, tag: "AT HOME", impact: "Make one room your comfortable reset" },
    { tone: "gold", icon: "i-bus", title: commuteTitle, copy: commuteCopy, tag: "LOWER-EMISSION OPTION", impact: "Compare one trip with a shared or active option" }
  ];
  $("#recommendation-grid").innerHTML = cards.map((card, index) => `<article class="recommendation-card"><div class="rec-topline"><span class="rec-icon ${card.tone}"><svg class="icon"><use href="#${card.icon}"/></svg></span><span class="rec-number">0${index + 1}</span></div><h3>${card.title}</h3><p>${card.copy}</p><span class="rec-tag"><svg class="icon"><use href="#i-check"/></svg>${card.impact}</span></article>`).join("");
  $("#swap-title").textContent = commuteTitle;
  $("#swap-copy").textContent = commuteCopy;
  $("#impact-copy").textContent = state.plannedSwap ? "Added to your plan. Your direct impact: one less solo-car trip, if this swap works for you." : "Your direct impact: one less solo-car trip, if this swap works for you.";
  $("#swap-button").innerHTML = state.plannedSwap ? "Added to my plan <svg class=\"icon\"><use href=\"#i-check\"/></svg>" : "Add this to my plan <svg class=\"icon\"><use href=\"#i-arrow\"/></svg>";
  renderHomeTips();
}

function renderHomeTips() {
  const core = [
    "Use a kitchen or bathroom exhaust fan while cooking or showering, if you have one.",
    "Avoid adding smoke indoors; keep candles and incense to a minimum on hazy days.",
    state.preferences.hasPurifier ? "Keep the purifier in your main room and follow its filter instructions." : "If you use an air purifier, follow the maker’s filter and room-size guidance."
  ];
  const extra = [
    "When outdoor air is poor, close windows during the worst periods if it is safe and comfortable to do so.",
    "After cooking, keep the exhaust running briefly to clear the room.",
    "Check your local health department for advice that fits your area and household."
  ];
  const tips = state.expandedTips ? [...core, ...extra] : core;
  $("#home-tips").innerHTML = tips.map((tip) => `<div class="tip-row"><span class="tip-check"><svg class="icon"><use href="#i-check"/></svg></span><span>${tip}</span></div>`).join("");
  $("#more-home-tips").innerHTML = state.expandedTips ? "Show fewer tips <svg class=\"icon\"><use href=\"#i-arrow\"/></svg>" : "Show me the home tips <svg class=\"icon\"><use href=\"#i-arrow\"/></svg>";
}

function render() {
  const points = forecastWindow();
  setAirCopy(points);
  drawChart(points);
  recommendations(points);
  syncRoomControls();
  updateActionProgress();
}

async function loadForecast() {
  const requestId = ++state.forecastRequestId;
  state.forecastController?.abort();
  const controller = new AbortController();
  state.forecastController = controller;
  const timer = setTimeout(() => controller.abort(), 9_000);
  const refreshButton = $("#refresh-button");
  refreshButton.setAttribute("aria-busy", "true");
  const city = { ...state.city };
  const status = $("#data-status-text");
  status.textContent = "Refreshing forecast…";
  try {
    const data = await airApi.fetchForecast(city, { signal: controller.signal });
    if (requestId !== state.forecastRequestId) return;
    state.air = data;
  } catch {
    if (requestId !== state.forecastRequestId) return;
    state.air = demoAir();
    state.air.isDemo = true;
  } finally {
    clearTimeout(timer);
    if (requestId === state.forecastRequestId) {
      state.forecastController = null;
      refreshButton.setAttribute("aria-busy", "false");
    }
  }
  if (requestId === state.forecastRequestId) render();
}

async function findLocations(query) {
  state.locationController?.abort();
  const controller = new AbortController();
  state.locationController = controller;
  const timer = setTimeout(() => controller.abort(), 7_000);
  try {
    return await airApi.searchLocations(query, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (state.locationController === controller) state.locationController = null;
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function resultLabel(location) {
  return [location.name, location.admin1, location.country].filter((value, index, list) => value && list.indexOf(value) === index).join(", ");
}

function renderSearchResults(results, message) {
  const list = $("#search-results");
  const input = $("#location-input");
  list.innerHTML = "";
  state.activeLocationIndex = -1;
  input.removeAttribute("aria-activedescendant");
  if (!results.length) {
    list.setAttribute("role", "status");
    list.removeAttribute("aria-label");
    const empty = document.createElement("div");
    empty.className = "search-result";
    empty.innerHTML = `<svg class="icon"><use href="#i-info"/></svg><span><strong>${message || "No matching cities"}</strong><small>Try a city and country, like “Delhi, India”.</small></span>`;
    list.append(empty);
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    return;
  }
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "City search results");
  results.forEach((location, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.id = `location-option-${index}`;
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", "false");
    button.tabIndex = -1;
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", "icon");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-pin");
    icon.append(use);
    const copy = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = location.name;
    const region = document.createElement("small");
    region.textContent = [location.admin1, location.country].filter(Boolean).join(", ");
    copy.append(name, region);
    button.append(icon, copy);
    button.addEventListener("click", () => chooseLocation(location));
    list.append(button);
  });
  list.hidden = false;
  input.setAttribute("aria-expanded", "true");
}

function setActiveLocation(index) {
  const input = $("#location-input");
  const options = [...$("#search-results").querySelectorAll('[role="option"]')];
  if (!options.length) return;
  state.activeLocationIndex = (index + options.length) % options.length;
  options.forEach((option, optionIndex) => option.setAttribute("aria-selected", String(optionIndex === state.activeLocationIndex)));
  const active = options[state.activeLocationIndex];
  input.setAttribute("aria-activedescendant", active.id);
  active.scrollIntoView?.({ block: "nearest" });
}

async function chooseLocation(location) {
  const latitude = numeric(location?.latitude);
  const longitude = numeric(location?.longitude);
  if (typeof location?.name !== "string" || !location.name.trim() || latitude === null || latitude < -90 || latitude > 90 || longitude === null || longitude < -180 || longitude > 180) {
    showToast("That location could not be used. Choose a city from the results.");
    return;
  }
  const changed = latitude !== Number(state.city.latitude) || longitude !== Number(state.city.longitude);
  state.locationRequestId += 1;
  state.locationController?.abort();
  state.locationController = null;
  state.city = { name: location.name.trim().slice(0, 120), admin1: typeof location.admin1 === "string" ? location.admin1.slice(0, 120) : "", country: typeof location.country === "string" ? location.country.slice(0, 120) : "", latitude, longitude };
  $("#location-input").value = resultLabel(state.city);
  $("#search-results").hidden = true;
  $("#location-input").setAttribute("aria-expanded", "false");
  $("#location-input").setAttribute("aria-busy", "false");
  $("#location-input").removeAttribute("aria-activedescendant");
  if (changed) state.air = null;
  window.aerowiseSceneSetCity?.(state.city);
  if (changed) render();
  await loadForecast();
  showToast(`Showing the modeled forecast for ${state.city.name}.`);
}

async function onLocationSubmit(event) {
  event.preventDefault();
  const query = $("#location-input").value.trim();
  if (query.length < 2 || query.length > 120) return showToast("Enter a city name between 2 and 120 characters.");
  const requestId = ++state.locationRequestId;
  $("#location-input").setAttribute("aria-busy", "true");
  try {
    const results = await findLocations(query);
    if (requestId !== state.locationRequestId) return;
    if (results.length === 1) return chooseLocation(results[0]);
    renderSearchResults(results, results.length ? "Choose the right location" : "No matching cities found");
  } catch {
    if (requestId !== state.locationRequestId) return;
    renderSearchResults([], "Location search is offline");
  } finally {
    if (requestId === state.locationRequestId) $("#location-input").setAttribute("aria-busy", "false");
  }
}

function openPreferences() {
  state.preferencesReturnFocus = document.activeElement;
  $("#household-select").value = state.preferences.household;
  $("#routine-select").value = state.preferences.routine;
  $("#purifier-select").checked = state.preferences.hasPurifier;
  $("#preferences-modal").hidden = false;
  $("#household-select").focus();
}

function closePreferences() {
  const wasOpen = !$("#preferences-modal").hidden;
  $("#preferences-modal").hidden = true;
  if (wasOpen && state.preferencesReturnFocus?.isConnected) state.preferencesReturnFocus.focus();
}

function setSidebarOpen(open, { restoreFocus = true } = {}) {
  const sidebar = $("#sidebar");
  const toggle = $("#menu-toggle");
  sidebar.classList.toggle("open", open);
  sidebar.inert = !open;
  sidebar.setAttribute("aria-hidden", String(!open));
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  if (open) $("#sidebar-close").focus();
  else if (restoreFocus) toggle.focus();
}

function trapPreferencesFocus(event) {
  if (event.key !== "Tab" || $("#preferences-modal").hidden) return;
  const dialog = $("#preferences-modal .preferences-modal");
  const focusable = [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
    .filter((element) => !element.hidden && element.getAttribute("aria-hidden") !== "true");
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
}

function savePreferences(event) {
  event.preventDefault();
  state.preferences = {
    household: $("#household-select").value,
    routine: $("#routine-select").value,
    hasPurifier: $("#purifier-select").checked
  };
  writePreferences(state.preferences);
  state.plannedSwap = false;
  render();
  closePreferences();
  showToast("Your daily plan is updated.");
}

function answerLocally(question) {
  const scale = selectedScale();
  const info = aqiInfo(scale.value, scale.name);
  const best = forecastWindow().reduce((lowest, point) => !lowest || point.value < lowest.value ? point : lowest, null);
  const hour = best?.time ? formatHour(best.time.split("T")[1]?.slice(0, 5)) : "the lower part of the hourly forecast";
  const lower = question.toLowerCase();
  const reading = scale.value === null ? "unavailable" : `${Math.round(scale.value)} ${scale.name}`;
  const opening = `For ${state.city.name}, the current modeled air reading is ${reading} (${info.label}).`;
  if (/walk|run|exercise|outside|outdoor/.test(lower)) return `${opening} The lower forecast in the next 12 hours is around ${hour}. If your plans are flexible, consider moving strenuous outdoor activity closer to that time. If the air feels uncomfortable or local advice says to stay in, follow that guidance.`;
  if (/home|room|indoor|window|purif|cook/.test(lower)) return `${opening} For home, focus on one room where you spend the most time: avoid adding smoke indoors, use an exhaust fan while cooking if available, and follow the instructions for any purifier. If outdoor air is poor, close windows during the worst periods only when it is safe and comfortable.`;
  if (/commute|car|travel|trip|bus|school|office/.test(lower)) return `${opening} Your routine is set to ${state.preferences.routine}. If it works for your route, compare a shared ride, transit, or combining errands for one trip. The direct change is one less solo-car trip when you make that swap.`;
  return `${opening} ${info.guidance} The lower forecast is around ${hour}. Consider one simple change: time an outdoor errand for that window, keep one room free from indoor smoke, or compare a shared option for a short trip.`;
}

async function shareUpdate() {
  const scale = selectedScale();
  const info = aqiInfo(scale.value, scale.name);
  const best = forecastWindow().reduce((lowest, point) => !lowest || point.value < lowest.value ? point : lowest, null);
  const lowerWindow = best?.time ? ` The lower point in the next 12 hours is around ${formatHour(best.time.split("T")[1]?.slice(0, 5))}.` : " Check the hourly forecast before making plans.";
  const message = `AeroWise air check for ${resultLabel(state.city)}: modeled ${scale.name} ${scale.value === null ? "unavailable" : Math.round(scale.value)} (${info.label}).${lowerWindow} This is a forecast, not an official monitor reading. Data: https://open-meteo.com/en/docs/air-quality-api`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "AeroWise local air update", text: message });
      showToast("Your air update is ready to share.");
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(message);
      showToast("Air update copied. Share it with your group.");
    } else {
      showToast("Sharing isn't available in this browser. Copy the location and AQI from the dashboard.");
    }
  } catch (error) {
    if (error.name !== "AbortError") showToast("Could not share the update just now.");
  }
}

async function askAssistant(event) {
  event.preventDefault();
  const input = $("#assistant-question");
  const answer = $("#assistant-answer");
  const question = input.value.trim() || "What should I keep in mind today?";
  answer.hidden = false;
  answer.classList.remove("error");
  answer.textContent = "Putting together a practical answer…";
  const button = $("#assistant-form button");
  button.disabled = true;
  try {
    const payload = {
      question,
      city: resultLabel(state.city),
      air: { aqi: selectedScale().value, scale: selectedScale().name, pm2_5: numeric(currentAir().pm2_5), bestWindow: forecastWindow().reduce((lowest, point) => !lowest || point.value < lowest.value ? point : lowest, null)?.time || null, status: aqiInfo(selectedScale().value, selectedScale().name).label },
      ...state.preferences
    };
    const result = await airApi.requestAdvice(payload, { signal: AbortSignal.timeout(18_000) });
    answer.textContent = result.mode === "ai" ? result.answer : answerLocally(question);
    if (result.mode === "demo") answer.textContent += "\n\nDemo answer · add a server API key to enable AI-generated replies.";
  } catch {
    answer.textContent = `${answerLocally(question)}\n\nLocal guide · the server AI service is unavailable.`;
    answer.classList.add("error");
  } finally {
    button.disabled = false;
    input.value = "";
  }
}


function syncRoomControls() {
  const room = $("#room-scene");
  const vent = $("#vent-toggle");
  const purifier = $("#purifier-toggle");
  if (!room || !vent || !purifier) return;
  room.classList.toggle("vent-open", state.ventOpen);
  room.classList.toggle("purifier-on", state.preferences.hasPurifier);
  vent.setAttribute("aria-pressed", String(state.ventOpen));
  purifier.setAttribute("aria-pressed", String(state.preferences.hasPurifier));
  $("#vent-toggle-label").textContent = state.ventOpen ? "OPEN" : "CLOSED";
  $("#purifier-toggle-label").textContent = state.preferences.hasPurifier ? "ON" : "OFF";
  $("#room-vent-copy").textContent = state.ventOpen
    ? "Window open · compare with outdoor conditions"
    : "Closed during poor outdoor-air periods";
  $("#room-purifier-copy").textContent = state.preferences.hasPurifier
    ? "Purifier selected in your routine"
    : "No purifier selected in your routine";
  const info = aqiInfo(selectedScale().value, selectedScale().name);
  let message = "Use exhaust ventilation during cooking. When outdoor air is poor, consider limiting outside-air intake if it is safe and comfortable.";
  if (state.ventOpen && info.level === "poor") {
    message = "Outdoor modeled air quality is currently poor. Consider closing windows during the worst periods if safe and comfortable; still manage cooking moisture and indoor sources.";
  } else if (state.ventOpen) {
    message = "When outdoor air is favorable, brief ventilation may help refresh a room. Re-check the forecast because conditions can change.";
  }
  if (state.preferences.hasPurifier) message += " Keep the purifier in the room you use most and follow the manufacturer's filter and room-size guidance.";
  $("#room-advice p").textContent = message;
}

function updateActionProgress() {
  const boxes = [...document.querySelectorAll(".impact-action")];
  boxes.forEach((box) => { box.checked = state.completedActions.has(box.value); });
  const completed = boxes.filter((box) => box.checked).length;
  const progress = boxes.length ? completed / boxes.length * 100 : 0;
  $("#action-progress").textContent = completed;
  $("#action-progress-track").setAttribute("aria-valuenow", String(completed));
  $("#action-progress-bar").style.width = `${progress}%`;
  $("#action-progress-copy").textContent = completed === boxes.length
    ? "Three small wins recorded. Keep choosing what works for you."
    : completed ? `${completed} action${completed === 1 ? "" : "s"} recorded. Keep it realistic and flexible.` : "Start with one action that fits your day.";
}

function calculateImpact(event) {
  event?.preventDefault();
  const distance = Number($("#trip-distance").value);
  const frequency = Number($("#trip-frequency").value);
  const before = $("#trip-before").value;
  const after = $("#trip-after").value;
  let result;
  try {
    result = calculateImpactValue({ distance, before, after, frequency });
  } catch {
    showToast("Enter a one-way distance between 0.1 and 1,000 km.");
    return;
  }
  const { rounded, positive } = result;
  $("#impact-result-value").textContent = result.difference === 0 ? rounded : `${positive ? "−" : "+"}${rounded}`;
  $("#impact-result-unit").textContent = result.difference === 0 ? "kg CO₂e difference" : positive ? "kg CO₂e estimated avoided" : "kg CO₂e additional emissions";
  const bar = Math.min(100, Math.max(0, Math.abs(result.difference) / 10 * 100));
  $("#impact-result-bar").style.width = `${bar}%`;
  $("#impact-result-copy").textContent = result.same
    ? "Both selected modes use the same illustrative factor, so this comparison shows no estimated difference."
    : positive
      ? `Across ${frequency} one-way trip${frequency === 1 ? "" : "s"} per week at ${distance} km each, this scenario estimates about ${rounded} kg CO₂e less than the selected usual mode.`
      : `This alternative has a higher illustrative factor than the selected usual mode. Consider a lower-emission option if practical.`;
}

function updateScrollProgress() {
  const indicator = $("#scroll-progress");
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const percent = max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 0;
  if (indicator) indicator.style.width = `${percent}%`;
}

function scheduleScrollProgress() {
  if (state.scrollProgressFrame !== null) return;
  state.scrollProgressFrame = requestAnimationFrame(() => {
    state.scrollProgressFrame = null;
    updateScrollProgress();
  });
}

function syncNavigation(targetHref) {
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", targetHref ? link.getAttribute("href") === targetHref : false);
  });
}

function init() {
  const date = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
  $("#today-date").textContent = date.toUpperCase();
  state.preferences = readPreferences();
  try {
    const saved = JSON.parse(localStorage.getItem("aerowise-actions") || "[]");
    if (Array.isArray(saved)) state.completedActions = new Set(saved.filter((item) => actionOptions.has(item)));
  } catch { state.completedActions = new Set(); }

  $("#location-form").addEventListener("submit", onLocationSubmit);
  $("#location-input").addEventListener("input", () => {
    state.locationRequestId += 1;
    state.locationController?.abort();
    state.locationController = null;
    $("#location-input").setAttribute("aria-busy", "false");
    $("#search-results").hidden = true;
    $("#location-input").setAttribute("aria-expanded", "false");
    $("#location-input").removeAttribute("aria-activedescendant");
  });
  $("#location-input").addEventListener("keydown", (event) => {
    const options = [...$("#search-results").querySelectorAll('[role="option"]')];
    if (event.key === "ArrowDown" && options.length) {
      event.preventDefault();
      setActiveLocation(state.activeLocationIndex + 1);
    } else if (event.key === "ArrowUp" && options.length) {
      event.preventDefault();
      setActiveLocation(state.activeLocationIndex < 0 ? options.length - 1 : state.activeLocationIndex - 1);
    } else if (event.key === "Enter" && state.activeLocationIndex >= 0) {
      event.preventDefault();
      options[state.activeLocationIndex]?.click();
    } else if (event.key === "Escape" && !$("#search-results").hidden) {
      $("#search-results").hidden = true;
      $("#location-input").setAttribute("aria-expanded", "false");
      $("#location-input").removeAttribute("aria-activedescendant");
    }
  });
  $(document).addEventListener("click", (event) => {
    if (!event.target.closest(".location-control")) {
      $("#search-results").hidden = true;
      $("#location-input").setAttribute("aria-expanded", "false");
      $("#location-input").removeAttribute("aria-activedescendant");
    }
  });
  window.addEventListener("aerowise:select-city", (event) => {
    if (event.detail) chooseLocation(event.detail);
  });
  $("#refresh-button").addEventListener("click", loadForecast);
  bindChartInteractions();
  $("#personalize-open").addEventListener("click", openPreferences);
  $("#modal-close").addEventListener("click", closePreferences);
  $("#preferences-modal").addEventListener("click", (event) => { if (event.target.id === "preferences-modal") closePreferences(); });
  $("#preferences-form").addEventListener("submit", savePreferences);
  $("#assistant-form").addEventListener("submit", askAssistant);
  $("#share-update").addEventListener("click", shareUpdate);
  $("#more-home-tips").addEventListener("click", () => { state.expandedTips = !state.expandedTips; renderHomeTips(); });
  $("#swap-button").addEventListener("click", () => { state.plannedSwap = !state.plannedSwap; recommendations(); showToast(state.plannedSwap ? "Added to your daily plan." : "Removed from your daily plan."); });
  $("#menu-toggle").addEventListener("click", () => setSidebarOpen(!$("#sidebar").classList.contains("open")));
  $("#sidebar-close").addEventListener("click", () => setSidebarOpen(false));
  $("#vent-toggle").addEventListener("click", () => { state.ventOpen = !state.ventOpen; syncRoomControls(); });
  $("#purifier-toggle").addEventListener("click", () => {
    state.preferences.hasPurifier = !state.preferences.hasPurifier;
    $("#purifier-select").checked = state.preferences.hasPurifier;
    writePreferences(state.preferences);
    render();
    showToast(state.preferences.hasPurifier ? "Purifier preference added to your plan." : "Purifier preference removed.");
  });
  $("#impact-form").addEventListener("submit", calculateImpact);
  ["trip-distance", "trip-before", "trip-after", "trip-frequency"].forEach((id) => $("#" + id).addEventListener("change", calculateImpact));
  document.querySelectorAll(".impact-action").forEach((box) => box.addEventListener("change", () => {
    if (actionOptions.has(box.value)) {
      if (box.checked) state.completedActions.add(box.value);
      else state.completedActions.delete(box.value);
    }
    try { localStorage.setItem("aerowise-actions", JSON.stringify([...state.completedActions])); } catch { /* storage can be disabled */ }
    updateActionProgress();
  }));
  document.querySelectorAll(".prompt-chip").forEach((button) => button.addEventListener("click", () => {
    $("#assistant-question").value = button.dataset.question || "";
    $("#assistant-question").focus();
  }));
  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => {
    syncNavigation(link.getAttribute("href"));
    setSidebarOpen(false, { restoreFocus: false });
    const destination = document.querySelector(link.getAttribute("href"));
    if (destination) {
      destination.setAttribute("tabindex", "-1");
      destination.focus({ preventScroll: true });
    }
  }));
  document.addEventListener("keydown", (event) => {
    trapPreferencesFocus(event);
    if (event.key === "Escape") {
      if (!$("#preferences-modal").hidden) closePreferences();
      else if ($("#sidebar").classList.contains("open")) setSidebarOpen(false);
    }
  });
  document.addEventListener("scroll", scheduleScrollProgress, { passive: true });
  window.addEventListener("resize", scheduleScrollProgress, { passive: true });
  renderHomeTips();
  updateActionProgress();
  syncRoomControls();
  calculateImpact();
  updateScrollProgress();
  loadForecast();
}
init();
