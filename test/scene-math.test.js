import test from "node:test";
import assert from "node:assert/strict";
import { cityVector, createGlobeProjector } from "../public/scene-math.mjs";

test("city vectors map equator and pole coordinates to the unit sphere", () => {
  assert.deepEqual(cityVector(0, 0), { x: 0, y: 0, z: 1 });
  const northPole = cityVector(90, 45);
  assert.ok(Math.abs(northPole.x) < 1e-12);
  assert.equal(northPole.y, 1);
  assert.ok(Math.abs(northPole.z) < 1e-12);
});

test("globe projector centers the facing city and hides the far side", () => {
  const project = createGlobeProjector({ yaw: 0, pitch: 0, width: 800, height: 400, radiusPx: 120 });
  const center = project(cityVector(0, 0));
  const farSide = project(cityVector(0, 180));
  assert.equal(center.x, 400);
  assert.equal(center.y, 200);
  assert.equal(center.visible, true);
  assert.equal(farSide.visible, false);
});

test("globe projector remains finite at city and viewport edge cases", () => {
  const project = createGlobeProjector({ yaw: 1.2, pitch: -0.55, width: 0, height: 1, radiusPx: 40 });
  const result = project(cityVector(37.7749, -122.4194));
  assert.ok(Number.isFinite(result.x));
  assert.ok(Number.isFinite(result.y));
  assert.equal(typeof result.visible, "boolean");
});
