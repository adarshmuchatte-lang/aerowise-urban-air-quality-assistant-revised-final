# AeroWise — Air Intelligence OS

AeroWise is a cinematic air-quality planning app. It pairs a locally rendered 3D Earth with modeled air-quality data, an hourly forecast, a flexible daily plan, an indoor-air concept lab, an illustrative commute comparison, and an optional server-side AI guide.

## Start the app

Requirements: Node.js 20 or newer. The app has no runtime npm dependencies.

```bash
npm start
```

Open <http://localhost:4173>. To choose a different port:

```powershell
$env:PORT = "4300"
npm start
```

City search and air forecasts use the Open-Meteo APIs and need an internet connection. The app does not request location permission. If forecast data cannot be loaded, it switches to clearly labeled **DEMO DATA**. Demo values are illustrative examples, not readings.

## Optional AI guide

The assistant uses the OpenAI Responses API only when a server-side API key is configured. Copy `.env.example` as a reference and set the values in the environment before starting the app; the server does not automatically load `.env`.

```powershell
$env:OPENAI_API_KEY = "your-key"
$env:OPENAI_MODEL = "gpt-6.2-astra"
npm start
```

Keep credentials on the server. Never add an API key to `public/`. When no key is set, the interface uses local guidance and labels the assistant as demo mode.

## Architecture

- `server.mjs` serves static files and the optional `/api/advice` endpoint. It applies security headers, bounded JSON parsing, input validation, a per-client request limit, a timeout and response-size cap for AI requests, and canonical-path checks for static files.
- Static assets are held in a bounded in-memory cache, compressed with Brotli or gzip when supported, and served with representation-specific ETags for conditional requests.
- `public/app.js` owns application state, page interactions, accessible search and chart controls, and rendering.
- `public/air-api.mjs` isolates Open-Meteo and assistant requests, bounded JSON reads, coordinate/result validation, cancellation signals, and small TTL caches.
- `public/air-core.mjs` contains the AQI categories, missing-data-safe forecast selection, preference validation, commute math, and bounded cache used by the app and tests.
- `public/scene.js` manages the procedural Earth texture, WebGL lifecycle, city markers, and CSS fallback. `public/scene-math.mjs` isolates and tests location projection math; city vectors are calculated on selection, and yaw/pitch trigonometry is shared once per frame. The renderer caps canvas pixel ratio and frame rate, coalesces resize work, and pauses when offscreen or hidden. Reduced-motion mode renders on demand; GPU resources are released on teardown.
- `test/` covers scene projection math, core calculations, saved preferences, cache limits, API request validation/caching, advice validation, compression negotiation, HTTP behavior, malformed and oversized requests, traversal attempts, rate-limit expiry, provider errors, and timeouts.

## Checks

```bash
npm run check
npm test
npm run size-check
npm run verify
```

`verify` runs syntax checks, the Node built-in test suite, and the 10 MB source-size check. No external test dependencies are needed. ESLint and Prettier are not configured. The automated suite checks core logic and HTTP behavior; it does not simulate assistive technology or run a full browser/device matrix.

Delivery verification: run `npm run verify` locally before submitting. The suite includes core logic, Node-server behavior, and the Vercel API adapters. Playwright, Puppeteer, ESLint, and Prettier are not configured, so no browser automation, accessibility scan, or lint/format check is claimed; perform a manual visual/device pass on the deployed URL.

## Data and interpretation

- Current and hourly air-quality data come from the [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api); city lookup comes from the [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api).
- Forecast responses are cached in memory for up to five minutes (16 locations); geocoding results are cached for up to 15 minutes (24 searches). A newer selection cancels the older forecast request. Cached forecasts remain modeled estimates.
- Static JavaScript, CSS, and markup are compressed when the client supports it; clients can reuse unchanged assets through ETag validation.
- AQI is an index. PM2.5, PM10, ozone, and nitrogen dioxide are shown in their own concentration units when supplied by the API.
- The globe's map texture and decorative lights are stylized illustrations, not satellite imagery or measured city-light data. The selected city marker uses the chosen coordinates.
- The forecast is a model estimate, not a street-level monitor reading, guarantee, or official alert. A lower forecast hour is not automatically safe for every person.
- The indoor room is a concept model with no indoor sensor. It does not measure or predict indoor pollutant levels.
- Commute factors are illustrative comparison values, not official local emissions accounting. The calculator does not estimate a local AQI change.
- AeroWise is not a medical device or official alert service. Follow local public-health advice for health decisions.

## Demo walkthrough

1. Rotate the planet, select a marker, or search for another city.
2. Read the AQI scale and pollutant units, then point out whether the app is showing modeled or demo data.
3. Focus an hourly chart point and press Enter or Space to inspect it.
4. Tune household and commute preferences, then review the daily protocol.
5. Change ventilation and purifier controls in the concept room.
6. Compare a trip using the clearly labeled illustrative emissions factors and record a small action.
7. Ask the assistant a practical question. Without an API key, the local guide remains available.

## Security and limits

Advice requests must be JSON and stay under 12 KB. The server validates field types and ranges before contacting OpenAI, limits each observed client address to 12 advice requests per minute by default, and bounds the limiter map to 10,000 entries. It does not trust forwarded-IP headers. Behind a reverse proxy, clients may share the proxy's address; the in-memory limit is not distributed across server instances, and expired entries are pruned when the map reaches its cap. Deploy a proxy-aware shared limiter if the app is exposed publicly. The OpenAI key stays server-side, provider errors are returned as a generic message, provider calls time out, and provider responses are bounded.

The security policy permits only the app itself, the two Open-Meteo hosts, and Google Fonts where needed. Inline scripts are disallowed. The app uses inline style updates for chart and planet positioning, so the style policy allows inline styles.

## Deployment

### Vercel

The repository includes a `vercel.json` configuration that serves the frontend from `public/` and exposes Node.js functions at `/api/health` and `/api/advice`. Connect the repository to Vercel and deploy the `main` branch. For generative responses, add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` as Vercel environment variables for Production, then redeploy. Without a key, the assistant deliberately returns local demo guidance.

### Long-running Node host

The original server remains available for hosts such as Render that run a long-lived Node process. Set the start command to `npm start`; the server listens on the port supplied by the host through `PORT` (defaulting to `4173` locally).

## Troubleshooting

- **Demo values appear:** the live forecast was unavailable; the UI labels the fallback.
- **City search is empty:** check connectivity and try a city name with a country.
- **The globe is not visible:** the renderer falls back to a CSS planet when WebGL is unavailable. Browser hardware acceleration may help.
- **Assistant uses local guidance:** set `OPENAI_API_KEY` in the server environment and restart it.
- **Fonts do not load:** system font fallbacks are provided.
