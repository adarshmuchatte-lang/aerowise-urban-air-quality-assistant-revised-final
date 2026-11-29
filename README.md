[AeroWise-README.md](https://github.com/user-attachments/files/35569956/AeroWise-README.md)
<div align="center">
  <img src="assets/aerowise-orbit.gif" alt="Animated AeroWise 3D globe, orbiting telemetry and air-intelligence console" width="100%" />

  <br />

  <h1>A E R O W I S E</h1>
  <h3>3D AIR INTELLIGENCE OS</h3>
  <p><em>See the air. Understand the signal. Plan a better day.</em></p>

  <p>
    <a href="https://aerowise-urban-air-quality-assistant-revise-adarshmuchatte-9045.vercel.app/"><strong>↗ Launch the live experience</strong></a>
    &nbsp; · &nbsp;
    <a href="PITCH.md">Read the pitch</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/EXPERIENCE-INTERACTIVE%203D-55F4C5?style=for-the-badge&labelColor=07111D" alt="Interactive 3D experience" />
    <img src="https://img.shields.io/badge/RENDERER-WEBGL%20EARTH-66E7FF?style=for-the-badge&labelColor=07111D" alt="WebGL Earth" />
    <img src="https://img.shields.io/badge/DATA-OPEN--METEO-9DB4C7?style=for-the-badge&labelColor=07111D" alt="Open-Meteo data" />
    <img src="https://img.shields.io/badge/RUNTIME-NODE.JS%2020%2B-77C783?style=for-the-badge&labelColor=07111D" alt="Node.js 20 or newer" />
  </p>

  <sub>Air-quality forecasts and planning tools wrapped in a cinematic, spatial interface. The animated banner is original decorative artwork—not live telemetry.</sub>
</div>

---

## ◉ The mission

Air-quality information is more useful when it helps people decide what to do next. **AeroWise** brings a selected city, available modeled forecast, hourly trend, and practical planning controls into one immersive interface.

The experience is organized around three actions:

| <sub>01 / OBSERVE</sub> | <sub>02 / UNDERSTAND</sub> | <sub>03 / ACT</sub> |
|:---|:---|:---|
| Explore a rotatable 3D Earth and select a location. | Read AQI, pollutant values, time trends, and data status. | Use a daily protocol, an indoor-air concept room, and a commute comparison. |

## ✦ Inside the experience

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 01 — Spatial Earth</h3>
      A locally rendered WebGL globe with city markers, procedural atmosphere, camera motion, and a CSS fallback. Reduced-motion and page-visibility handling help keep rendering considerate of the device.
    </td>
    <td width="50%" valign="top">
      <h3>📡 02 — Forecast console</h3>
      City geocoding, available current modeled values, hourly trends, separate AQI scales, pollutant concentrations, freshness labels, and explicit demo-data fallback.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>✧ 03 — Daily air protocol</h3>
      Contextual suggestions shaped by the selected location, modeled forecast, and preferences. Guidance is designed to help with planning—not diagnose or guarantee safety.
    </td>
    <td width="50%" valign="top">
      <h3>🏠 04 — Indoor-air concept lab</h3>
      Interactive ventilation and purifier controls for exploring possible routines. This is a concept visualization, not an indoor air sensor or prediction model.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🚲 05 — Commute impact studio</h3>
      Compare editable travel scenarios using illustrative emissions factors, distance, and trip frequency. Estimates are comparisons, not official local emissions accounting.
    </td>
    <td width="50%" valign="top">
      <h3>🤖 06 — Air Assistant</h3>
      Built-in local guidance always remains available. When configured, a server-side OpenAI Responses API integration can generate contextual replies without exposing the key in browser code.
    </td>
  </tr>
</table>

## ⌘ System architecture

<div align="center">
  <img src="assets/aerowise-system-map.svg" alt="AeroWise animated architecture map showing the path from city input to forecast data, 3D experience, and optional server-side AI" width="100%" />
</div>

```mermaid
flowchart TD
    A[City selection / coordinates] --> B[Open-Meteo geocoding]
    A --> C[Open-Meteo Air Quality API]
    B --> D[Validated location]
    C --> E[Validated modeled forecast]
    E --> F[Bounded client cache]
    D --> G[Browser application]
    F --> G
    G --> H[Interactive WebGL Earth]
    G --> I[Hourly forecast and AQI console]
    G --> J[Daily protocol and commute studio]
    G --> K[Air Assistant]
    K --> L[Built-in local guidance]
    K -. optional server key .-> M[OpenAI Responses API]
```

### Technology stack

- **Frontend:** semantic HTML, CSS, modern JavaScript modules, SVG-based charts and a locally rendered WebGL scene.
- **Data:** Open-Meteo Air Quality API and Geocoding API.
- **Server:** dependency-light Node.js server for local use; Vercel Node.js functions for `/api/health` and `/api/advice`.
- **Quality and safety:** Node's built-in test runner, coordinate and request validation, bounded responses and caches, timeout/cancellation handling, security headers, and server-only AI credentials.

## ⚡ Run locally

**Requirements:** Node.js 20 or newer and an internet connection for live city/forecast data.

```bash
npm start
```

Open <http://localhost:4173>.

On Windows PowerShell, choose another port if needed:

```powershell
$env:PORT = "4300"
npm start
```

### Optional AI responses

The app does not require an AI key. To enable generated assistant responses for the current PowerShell session, set the key on the server before starting it:

```powershell
$env:OPENAI_API_KEY = "your-key"
$env:OPENAI_MODEL = "gpt-6.2-astra"
npm start
```

The Node server does not automatically load `.env` files. In Vercel, add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`) through the project's environment settings, then redeploy. **Never place a real key in `public/` or commit it to GitHub.** Without the key, the assistant uses local demo guidance.

## 🧪 Verify the project

```bash
npm run check
npm test
npm run size-check
npm run verify
```

`npm run verify` runs JavaScript syntax checks, the built-in Node test suite, and the source-size guard. The suite covers the AQI and preference logic, cache behavior, forecast handling, city projection math, server requests, input validation, compression, request limits, and Vercel API adapters. It is not a substitute for testing in real browsers and devices.

## 🛰️ API map

| Method | Route | Purpose |
|:---|:---|:---|
| `GET` | `/api/health` | Returns service status and whether an AI key is configured. |
| `POST` | `/api/advice` | Validates an assistant request and uses OpenAI when configured; otherwise returns local guidance. |
| `GET` | Open-Meteo Air Quality API | Supplies modeled pollutant values and hourly forecast. |
| `GET` | Open-Meteo Geocoding API | Resolves a city search to coordinates. |

## 🧭 Data honesty

- **Modeled forecast ≠ street-level measurement.** The selected model point may differ from a nearby regulatory monitor.
- **AQI ≠ concentration.** AQI is an index; PM2.5, PM10, ozone, and nitrogen dioxide use their own concentration units when returned by the provider.
- **Demo values are examples.** If live data cannot be retrieved, the app labels the data as demo mode instead of representing examples as observations.
- **The 3D atmosphere is decorative.** Glow, particles, gridlines, and land artwork are visual elements—not measured pollution plumes, satellite imagery, or city-light observations.
- **The indoor-air scene is conceptual.** AeroWise does not read a physical indoor sensor or predict actual room conditions.
- **Commute outputs are illustrative estimates.** They compare assumptions supplied to the calculator; they do not establish local AQI improvements.
- AeroWise is a planning aid, not a medical device or official emergency-alert service. Follow local public-health advice for health decisions.

## 🎬 Demo walkthrough

1. Rotate the globe and choose a city marker or search for a location.
2. Read the current AQI scale, pollutant units, and visible live/demo status.
3. Explore the hourly chart and inspect a point with pointer or keyboard.
4. Customize routine preferences and open the daily protocol.
5. Try ventilation and purifier controls in the indoor-air concept room.
6. Compare commute scenarios using the clearly labeled illustrative factors.
7. Ask the Air Assistant a practical question; local guidance remains available without a key.

## 🚀 Deploy to Vercel

The repository includes `vercel.json`, which serves the frontend from `public/` and maps the `api/*.mjs` functions. Import this repository into Vercel with the repository root as the project root. Keep the output directory set to `public` (as specified in `vercel.json`). After deploying, test both the homepage and `/api/health` from a browser.

---

<div align="center">
  <sub>BUILT FOR CLEARER DECISIONS · POWERED BY MODELED DATA · DESIGNED FOR THE SPATIAL WEB</sub>
</div>
