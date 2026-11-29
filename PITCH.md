# AeroWise — Air Intelligence OS

## The idea

An AQI number is not a plan. AeroWise turns a local air-quality model into everyday choices: when to schedule an outdoor activity, how to make a room more comfortable, and whether another commute option fits the day.

## What makes the experience distinctive

- A self-contained interactive WebGL Earth with a procedural map, atmosphere, animated orbital environment, and selectable city markers.
- A cinematic dark interface designed around environmental telemetry rather than a generic admin dashboard.
- Actual modeled Open-Meteo data when available, explicit demo states when not, and a responsive hourly forecast view.
- Household-aware recommendations, a controllable conceptual room, a transparent illustrative travel-emissions scenario, and an optional server-side AI assistant.

## 90-second demo script

1. **Hook:** Start on the glowing Earth, drag to rotate it, and choose a city marker.
2. **Signal:** Point to the AQI state and pollutant readouts. Explain that these are modeled data and that demo mode is labeled if the API is down.
3. **Timing:** Hover over the hourly curve and show the forecast's lowest value within the displayed window—without claiming it is guaranteed safe.
4. **Personalization:** Select a household/routine preference and show the daily plan adapt.
5. **Experience:** Toggle the indoor room's window and purifier controls, then explain that the illustration is conceptual and not an indoor sensor.
6. **Action:** Compare a solo-car trip with transit/cycling, mark one practical action, and share the local air update.
7. **AI:** Ask “Is this a good time to go running?” Show the secured server integration if configured, otherwise the local guidance fallback.

## Responsible product boundaries

AeroWise is a planning assistant, not an official alert service or medical device. Forecasts can differ from near-street sensor readings. The planet texture is a stylized illustration, and the commute calculator uses illustrative default emissions factors rather than official local accounting. Any public release should verify those factors against a sourced, region-appropriate methodology.
