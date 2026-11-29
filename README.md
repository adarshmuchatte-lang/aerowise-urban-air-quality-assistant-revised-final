[AeroWise-Crazy-3D-README (1).md](https://github.com/user-attachments/files/35570582/AeroWise-Crazy-3D-README.1.md)
<div align="center">
  <img src="assets/aerowise-world-loop.gif" alt="Looping 3D AeroWise world render with orbital telemetry and a scanning atmosphere; decorative artwork, not live measurements" width="100%" />

  <br />

  <h1>ＡＥＲＯＷＩＳＥ</h1>
  <h3>3D AIR INTELLIGENCE OS</h3>
  <p><strong>See the air. Understand the signal. Plan a better day.</strong></p>
  <p>A cinematic urban air-quality assistant combining a rotatable WebGL Earth, modeled forecasts, a daily planning protocol, an indoor-air concept lab, and a commute comparison studio.</p>

  <p>
    <a href="https://aerowise-urban-air-quality-assistant-revised-final-qpxqpye81.vercel.app/"><strong>↗ Open live deployment</strong></a>
    &nbsp; · &nbsp;
    <a href="https://github.com/adarshmuchatte-lang/aerowise-urban-air-quality-assistant-revised-final"><strong>Source code</strong></a>
    &nbsp; · &nbsp;
    <a href="PITCH.md"><strong>Pitch deck notes</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/EXPERIENCE-INTERACTIVE%203D-55F4C5?style=for-the-badge&labelColor=07111D" alt="Interactive 3D" />
    <img src="https://img.shields.io/badge/RENDERER-WEBGL%20EARTH-66E7FF?style=for-the-badge&labelColor=07111D" alt="WebGL Earth" />
    <img src="https://img.shields.io/badge/DATA-OPEN--METEO-9DB4C7?style=for-the-badge&labelColor=07111D" alt="Open-Meteo data" />
    <img src="https://img.shields.io/badge/RUNTIME-NODE.JS%2020%2B-77C783?style=for-the-badge&labelColor=07111D" alt="Node 20+" />
    <img src="https://img.shields.io/badge/TESTS-24%20AUTOMATED-8C7BFF?style=for-the-badge&labelColor=07111D" alt="24 automated tests in the current suite" />
  </p>
  <sub>Visual rule: the animation below is decorative artwork; all in-app values are sourced from the model or explicitly labelled demo data.</sub>
</div>

---

## ✦ The atmosphere, in motion

<div align="center">
  <img src="assets/aerowise-orbit.gif" alt="Animated AeroWise air-intelligence interface concept with a rotating globe, orbiting telemetry, and decorative signal bars" width="100%" />
</div>

AeroWise is built around a simple flow: **observe → understand → act**. Rather than presenting a single AQI number in isolation, it combines a selected location and its available forecast with context, trends, and practical planning tools.

<details>
  <summary><strong>⚡ Jump to a section</strong></summary>

  - [Core experience](#-the-core-experience)
  - [Visual gallery](#-visual-design-gallery)
  - [Architecture](#-system-architecture)
  - [Technology](#-built-with)
  - [Run locally](#-run-locally)
  - [Verification](#-verification)
  - [API map](#-api-map)
  - [Data honesty](#-data-honesty)
  - [Deploy to Vercel](#-deploy-to-vercel)
</details>

## 🌐 The core experience

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 / Spatial Earth</h3>
      A locally rendered WebGL scene with a procedural globe, atmospheric glow, city markers, camera motion, and a CSS fallback. Rendering is capped and pauses when the scene is offscreen or the page is hidden; reduced-motion mode avoids continuous animation.
    </td>
    <td width="50%" valign="top">
      <h3>02 / Forecast console</h3>
      City search via Open-Meteo Geocoding, available current modeled values, an hourly AQI/PM2.5 trend, distinct AQI scales, pollutant concentrations, freshness labels, and clearly marked demo fallback.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 / Daily air protocol</h3>
      Practical suggestions that combine the selected city, available modeled forecast, and preferences. It is a planning guide—not a diagnosis, an official alert, or a promise that an activity is risk-free.
    </td>
    <td width="50%" valign="top">
      <h3>04 / Indoor-air concept lab</h3>
      Interactive ventilation and purifier controls for exploring routines. This is a conceptual visualizer; the project has no physical indoor sensor and does not predict actual room conditions.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 / Commute impact studio</h3>
      Compare trip scenarios using distance, frequency, and editable illustrative emissions factors. Results are rough comparisons rather than official local emissions accounting or predictions of local AQI changes.
    </td>
    <td width="50%" valign="top">
      <h3>06 / Air Assistant</h3>
      Built-in local guidance is available without credentials. When `OPENAI_API_KEY` is configured, a server-side OpenAI Responses API integration can generate contextual replies without placing the secret in browser code.
    </td>
  </tr>
</table>

## 🎨 Visual design gallery

<div align="center">
  <img src="assets/aerowise-world-render.webp" alt="Cinematic 3D concept render of Earth, smart city, renewable energy, and orbiting environmental telemetry" width="100%" />
</div>

<p align="center"><em>3D environment artwork — a visual mood piece, not a map, measurement, or screenshot of the running app.</em></p>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/aerowise-concept-board-01.webp" alt="Illustrative AeroWise visual concept board with a neon Earth and layered dashboard-style panels" width="100%" />
      <p align="center"><strong>Spatial interface direction</strong><br /><sub>Illustrative concept artwork; UI labels and values are not live.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="assets/aerowise-concept-board-02.webp" alt="Illustrative AeroWise sci-fi visual concept board with a floating city and neon interface" width="100%" />
      <p align="center"><strong>City and signal atmosphere</strong><br /><sub>AI-generated moodboard, not an application screenshot.</sub></p>
    </td>
  </tr>
</table>

<details>
  <summary><strong>More concept artwork</strong></summary>
  <div align="center">
    <img src="assets/aerowise-concept-board-03.webp" alt="Additional illustrative AeroWise README and product design concept board" width="88%" />
  </div>
  <p align="center"><sub>These boards are visual explorations. Use the deployed interface—not concept art—as the source of truth for current features, measurements, and status.</sub></p>
</details>

## ⌘ System architecture

<div align="center">
  <img src="assets/aerowise-system-map.svg" alt="System map showing the browser, Open-Meteo geocoding and air-quality APIs, WebGL scene, local guidance, and optional server-side AI" width="100%" />
</div>

```mermaid
flowchart LR
    A[City search / coordinates] --> B[Open-Meteo Geocoding API]
    A --> C[Open-Meteo Air Quality API]
    B --> D[Validated selected city]
    C --> E[Validated modeled forecast]
    D --> F[Browser application]
    E --> G[Bounded forecast cache]
    G --> F
    F --> H[WebGL Earth + charts]
    F --> I[Daily protocol + commute studio]
    F --> J[Indoor-air concept]
    F --> K[Air Assistant]
    K --> L[Local guidance fallback]
    K -. optional server key .-> M[/api/advice → OpenAI Responses API]
    N[/api/health/] --> O[Health + AI-config status]
```

## 🧰 Built with

| Layer | Implementation |
|:---|:---|
| Frontend | Semantic HTML, responsive CSS, modern JavaScript modules, SVG chart interactions |
| 3D | Locally rendered WebGL scene, procedural Earth texture, tested projection math, graceful CSS fallback |
| Air data | [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) |
| City lookup | [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) |
| Local server | Dependency-light Node.js server in `server.mjs` |
| Vercel API | Node.js functions in `api/health.mjs` and `api/advice.mjs` |
| Optional AI | Server-side OpenAI Responses API integration; never required for local guidance |
| Quality | Node's built-in test runner, input validation, bounded reads/caches, request limits, timeouts, security headers |

## ⚡ Run locally

**Requirements:** Node.js 20+ and internet access for city search and modeled air-quality data. Runtime npm dependencies are not required for the current app.

```bash
git clone https://github.com/adarshmuchatte-lang/aerowise-urban-air-quality-assistant-revised-final.git
cd aerowise-urban-air-quality-assistant-revised-final
npm start
```

Open <http://localhost:4173>.

Windows PowerShell — use a different port if `4173` is occupied:

```powershell
$env:PORT = "4300"
npm start
```

### Optional generated assistant responses

The assistant falls back to local guidance if an AI key is not set. To enable optional generated replies in the current PowerShell session:

```powershell
$env:OPENAI_API_KEY = "your-key"
$env:OPENAI_MODEL = "gpt-6.2-astra"
npm start
```

The local server does not automatically load `.env` files. On Vercel, add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` in Project Settings → Environment Variables, then redeploy. **Never add a real key to `public/` or commit it to GitHub.**

## 🧪 Verification

```bash
npm run check
npm test
npm run size-check
npm run verify
```

`npm run verify` runs JavaScript syntax checks, the built-in Node test suite, and the source-size guard. The current suite contains 24 tests for AQI classification, forecast-window selection, preference storage, bounded caching, city projection math, API validation, HTTP behavior, compression, rate limiting, error handling, and Vercel function adapters.

<details>
  <summary><strong>What automated verification does and does not mean</strong></summary>

  The tests cover the core logic and server behavior; they are not a full browser/device matrix. Playwright, Puppeteer, ESLint, and Prettier are not configured in this repository, so no automated end-to-end browser run, accessibility audit, or lint/format check is claimed. Before submitting, manually test the deployed page at desktop and mobile widths.
</details>

## 🔌 API map

| Method | Route / service | Purpose |
|:---|:---|:---|
| `GET` | `/api/health` | Returns `{ "ok": true }` and whether an AI key is configured. |
| `POST` | `/api/advice` | Validates an assistant request and returns OpenAI-generated output when configured, otherwise local demo guidance. |
| `GET` | Open-Meteo Air Quality API | Current modeled pollutant values and hourly forecast. |
| `GET` | Open-Meteo Geocoding API | Resolves city names into validated coordinates. |

## 🧭 Data honesty is a feature

- **Modeled forecast ≠ street-level measurement.** A model grid can differ from nearby regulatory monitors.
- **AQI ≠ pollutant concentration.** AQI is an index; PM2.5, PM10, ozone, and nitrogen dioxide keep their own units when supplied.
- **Demo data is illustrative.** When the data service is unavailable, the app labels sample values as demo mode rather than pretending they are live observations.
- **The 3D atmosphere is decorative.** Glow, particles, rings, and map artwork are not measured pollution plumes or satellite imagery.
- **Indoor controls are conceptual.** AeroWise does not read a physical indoor air sensor.
- **Commute results are estimates.** The calculator compares user-selected scenarios and illustrative factors; it does not prove local AQI improvement.
- AeroWise is a planning aid, not a medical device or official emergency-alert service. Follow local public-health guidance for health decisions.

## 🎬 Demo walkthrough

1. Rotate the globe and select a city marker, or search for a city.
2. Read AQI, pollutant units, freshness, and live/demo status.
3. Explore the hourly chart and focus a point with a pointer or keyboard.
4. Set household/routine preferences and open the daily protocol.
5. Change ventilation and purifier controls in the indoor-air concept lab.
6. Compare commute scenarios and inspect the illustrative estimate.
7. Ask the Air Assistant a practical question, with or without an optional AI key.

## 🚀 Deploy to Vercel

The repository includes `vercel.json`, which serves the frontend from `public/` and exposes the `api/*.mjs` serverless functions. Import the repository into Vercel with the repository root as the project root; the output directory is set to `public` in the project configuration.

After deployment, verify both:

- Application: <https://aerowise-urban-air-quality-assistant-revised-final-qpxqpye81.vercel.app/>
- Health JSON: <https://aerowise-urban-air-quality-assistant-revised-final-qpxqpye81.vercel.app/api/health>

A `READY` build means Vercel finished deployment; it does not replace a manual browser check of forecast loading, city search, or assistant behavior.

---

<div align="center">
  <img src="assets/aerowise-world-loop.gif" alt="Looping globe and city artwork" width="76%" />
  <h3>Breathe smarter. Plan more thoughtfully.</h3>
  <sub>BUILT FOR CLEARER DECISIONS · POWERED BY MODELED DATA · DESIGNED FOR THE SPATIAL WEB</sub>
  <br />
  <a href="https://github.com/adarshmuchatte-lang/aerowise-urban-air-quality-assistant-revised-final">GitHub Repository</a>
  &nbsp; · &nbsp;
  <a href="https://aerowise-urban-air-quality-assistant-revised-final-qpxqpye81.vercel.app/">Live Deployment</a>
</div>
