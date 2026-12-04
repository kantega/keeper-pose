import assert from "node:assert/strict";
import { test } from "node:test";

import {
  angleDeg,
  hipY,
  kneeAngle,
  lowestPoint,
  movementOnset,
  torsoCentre,
} from "../web/metrics.js";

function pose(overrides = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const base = {
    11: { x: 0.45, y: 0.3 },
    12: { x: 0.55, y: 0.3 },
    23: { x: 0.46, y: 0.5 },
    24: { x: 0.54, y: 0.5 },
    25: { x: 0.46, y: 0.65 },
    26: { x: 0.54, y: 0.65 },
    27: { x: 0.46, y: 0.8 },
    28: { x: 0.54, y: 0.8 },
  };
  for (const [i, p] of Object.entries({ ...base, ...overrides })) {
    lm[i] = { visibility: 1, ...p };
  }
  return lm;
}

test("angleDeg gives a right angle", () => {
  assert.equal(Math.round(angleDeg({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 90);
});

test("angleDeg returns null for a zero-length vector", () => {
  assert.equal(angleDeg({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), null);
});

test("kneeAngle is 180 for straight legs", () => {
  assert.equal(Math.round(kneeAngle(pose())), 180);
});

test("kneeAngle drops when the knees bend", () => {
  const bent = pose({ 25: { x: 0.4, y: 0.65 }, 26: { x: 0.6, y: 0.65 } });
  assert.ok(kneeAngle(bent) < 140);
});

test("kneeAngle ignores a hidden leg and returns null with none", () => {
  const oneLeg = pose({ 27: { x: 0.46, y: 0.8, visibility: 0.1 } });
  assert.equal(Math.round(kneeAngle(oneLeg)), 180);
  const none = pose({
    27: { x: 0.46, y: 0.8, visibility: 0.1 },
    28: { x: 0.54, y: 0.8, visibility: 0.1 },
  });
  assert.equal(kneeAngle(none), null);
});

test("torsoCentre and hipY", () => {
  const c = torsoCentre(pose());
  assert.ok(Math.abs(c.x - 0.5) < 1e-9);
  assert.ok(Math.abs(c.y - 0.4) < 1e-9);
  assert.ok(Math.abs(c.size - 0.2) < 1e-9);
  assert.equal(hipY(pose()), 0.5);
});

function series(moveAt, dx) {
  const frames = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 30;
    const shift = t >= moveAt ? dx * (t - moveAt) * 10 : 0;
    frames.push({ t, centre: { x: 0.5 + shift, y: 0.4, size: 0.2 }, hipY: 0.5 });
  }
  return frames;
}

test("movementOnset finds the first movement after the cue", () => {
  const r = movementOnset(series(1.2, -0.05), 1.0);
  assert.equal(r.direction, "left");
  assert.ok(r.onset > 0.2 && r.onset < 0.35, `onset ${r.onset}`);
});

test("movementOnset reports right and null without movement", () => {
  assert.equal(movementOnset(series(1.2, 0.05), 1.0).direction, "right");
  assert.equal(movementOnset(series(99, 0.05), 1.0), null);
});

test("movementOnset needs a baseline before the cue", () => {
  assert.equal(movementOnset(series(1.2, 0.05), 0.0), null);
});

test("lowestPoint picks the largest hip y in the window", () => {
  const frames = [
    { t: 0.1, hipY: 0.5 },
    { t: 0.2, hipY: 0.62 },
    { t: 0.3, hipY: null },
    { t: 0.9, hipY: 0.7 },
  ];
  assert.equal(lowestPoint(frames, 0, 0.5).t, 0.2);
});

test("movementOnset flags movement during the baseline as a false start", () => {
  assert.deepEqual(movementOnset(series(0.8, 0.05), 1.0), { falseStart: true });
});

test("movementOnset flags a reaction under 100 ms as a false start", () => {
  assert.deepEqual(movementOnset(series(1.0, 0.2), 1.0), { falseStart: true });
});
