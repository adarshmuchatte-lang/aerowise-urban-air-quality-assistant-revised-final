<p align="center">
  <img src="assets/aerowise-mark.svg" width="78" alt="AeroWise orbital Earth logo" />
</p>

<h1 align="center">A E R O W I S E</h1>
<p align="center"><strong>Air Intelligence OS</strong><br />Turn an air-quality forecast into a day that feels easier to plan.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20%2B-4aa3df?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20 or newer" />
  <img src="https://img.shields.io/badge/tests-21%20passing-29bd78?style=for-the-badge" alt="21 automated tests passing" />
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-46c7d7?style=for-the-badge" alt="Zero runtime dependencies" />
</p>

<p align="center">
  <img src="assets/readme-hero.gif" width="100%" alt="Animated illustration of a glowing, rotating Earth beside a sample AQI card and an hourly trend line" />
</p>

<p align="center"><sub>Original animated concept art for this README. The sample AQI is illustrative; it is not a live reading or a screenshot of the app.</sub></p>

<p align="center"><a href="#get-started">Launch it</a> · <a href="#the-experience">Explore the experience</a> · <a href="#engineering">See how it is built</a> · <a href="#responsible-by-design">Read the data boundaries</a></p>

---

## The idea

An AQI number is not a plan. AeroWise brings a location-based air-quality forecast together with practical choices: **when to schedule an outdoor activity, how to make a room more comfortable, and which commute options are worth comparing.**

The interface is built around a locally rendered 3D Earth, environmental telemetry, and small actions that can fit into a real day.

## The experience

| Signal | What you can do |
| --- | --- |
| 🌍 **Explore** | Rotate the procedural 3D Earth, select a city marker, or search for a location. |
| 🌫️ **Understand** | Review modeled AQI, pollutant concentrations, units, and the selected AQI scale. |
| 🕒 **Choose a time** | Scan the hourly forecast and inspect a point on the chart with a pointer or keyboard. |
| 🏡 **Make a plan** | Get flexible household and routine-based suggestions; adjust the conceptual indoor-air room. |
| 🚲 **Compare a trip** | Compare travel modes with clearly labeled illustrative emissions factors. |
| ✨ **Ask for guidance** | Use the local helper by default, or configure the optional server-side AI assistant. |

<p align="center"><strong>Select a place → inspect the model → find a useful hour → choose one practical action.</strong></p>

## Get started

**Requirements:** Node.js 20 or newer. No npm install step is needed; the project has no runtime npm dependencies.

Open a terminal in the extracted project directory—the one containing `package.json`—and run:

```bash
npm start
```

Then open **[http://localhost:4173](http://localhost:4173)**.

To use a different port in PowerShell:

```powershell
$env:PORT = "4300"
npm start
```

City search and forecasts use Open-Meteo and need an internet connection. If the forecast is unavailable, the app uses clearly labeled demo values. Demo values are examples, not measurements.

### Optional AI guide

The app works without an API key. To enable AI-generated guidance, set the key in the server environment before starting the app:

```powershell
$env:OPENAI_API_KEY = "your-key"
$env:OPENAI_MODEL = "gpt-6.2-astra"
npm start
```

The key stays on the server. Never put it in `public/` or commit a real key. `.env.example` is a reference; the server does not automatically load a `.env` file.

## A quick demo route

1. **Start at the planet.** Rotate it and pick a marker, or search for a city.
2. **Read the signal.** Check the AQI scale and pollutant units; confirm whether the card shows modeled data or demo data.
3. **Find a window.** Focus a point on the hourly curve and press Enter or Space to inspect it.
4. **Make it personal.** Set a household and routine, then review the flexible daily plan.
5. **Try one action.** Explore the indoor-room controls or compare a commute option.
6. **Ask a question.** Without a key, the local guidance helper is ready to use.

## Engineering

```text
server.mjs                 Dependency-free Node HTTP server
public/app.js              UI state, interaction, charts, and page rendering
public/air-api.mjs         Forecast, geocoding, and assistant requests
public/air-core.mjs        Testable AQI, preference, forecast, and trip logic
public/scene.js            WebGL Earth lifecycle, markers, and CSS fallback
public/scene-math.mjs      Reusable, tested sphere projection math
test/                      Node built-in test suite
scripts/check-size.mjs     Submission source-size guard
assets/                    README logo and original animated hero art
```

The globe uses a procedural texture rather than a downloaded map image. City vectors are cached, camera rotation math is shared across markers each frame, the render loop pauses while the globe is offscreen or the tab is hidden, and WebGL resources are released on teardown. The renderer also caps pixel ratio and frame rate and respects reduced-motion settings.

### Checks

```bash
npm run check
npm test
npm run size-check
npm run verify
```

The current suite has **21 passing Node tests** covering core calculations, projection geometry, API validation and caches, compression negotiation, HTTP routes, request limits, and provider failure paths. `npm run verify` combines syntax checks, tests, and the 10 MiB source-size check. No external test dependency is required.

Browser end-to-end automation, visual viewport checks, assistive-technology testing, and FPS profiling are not part of the automated suite. ESLint and Prettier are not configured.

## Responsible by design

- **Forecasts:** Open-Meteo data is modeled; it is not a street-level sensor reading or a guarantee. Demo values are labeled when live data cannot be loaded.
- **Pollutants:** AQI is an index. Pollutant concentrations use their own units when returned by the API.
- **Earth art:** The procedural map and decorative city lights are illustrations, not satellite imagery or measured light data.
- **Indoor room:** The room is a concept lab with no indoor sensor. Its controls do not measure or predict real indoor pollutant levels.
- **Commute comparison:** Emissions factors are illustrative defaults, not official local accounting. The calculator does not estimate a local AQI change.
- **Health:** AeroWise is not a medical device or emergency-alert service. Follow local public-health guidance for health decisions.

## Security and deployment notes

The optional assistant uses a server-side OpenAI key. The server bounds request size and provider time, validates input before the provider call, and keeps provider errors generic. Static assets have security headers, bounded caching, content compression, ETags, and path checks.

The advice rate limit is in memory and applies per observed client address. It is not shared across instances; behind a reverse proxy, clients can appear to share one address. A public multi-instance deployment should use a proxy-aware shared limiter. This is a long-running Node server—deploy it to a host that supports `npm start` and the `PORT` environment variable; a static-only export will not provide the assistant endpoint.

## A note about the README animation

`assets/readme-hero.gif` and `assets/aerowise-mark.svg` are included in this repository and work as relative links on GitHub. The animation is original concept art made for the README, not a captured app screen. Its sample **42 AQI** label is deliberately marked illustrative and is not app data.

---

<p align="center"><sub>Built around a simple thought: a clearer forecast is most useful when it helps someone choose what to do next.</sub></p>
