import assert from "node:assert/strict";
import { test } from "node:test";

import { averageTime, measure, reaction, startFrame } from "../web/metrics.js";

function pose(overrides = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const base = {
    11: { x: 0.45, y: 0.3 },
    12: { x: 0.55, y: 0.3 },
    15: { x: 0.45, y: 0.45 },
    16: { x: 0.55, y: 0.45 },
  };
  for (const [i, p] of Object.entries({ ...base, ...overrides })) {
    lm[i] = { visibility: 1, ...p };
  }
  return lm;
}

// Seated at the PC: shoulder width 0.1, wrists in front of the chest.
function frame(t, leftWristX = 0.45, rightWristX = 0.55) {
  return { t, shoulderWidth: 0.1, leftWristX, rightWristX };
}

test("measure gives shoulder width and wrists", () => {
  const m = measure(pose({ 16: { x: 0.6, y: 0.4, visibility: 0.1 } }));
  assert.equal(m.shoulderWidth.toFixed(2), "0.10");
  assert.equal(m.leftWristX, 0.45);
  assert.equal(m.rightWristX, null);
});

test("measure without shoulders has no width", () => {
  assert.equal(measure(pose({ 11: { x: 0.45, y: 0.3, visibility: 0.1 } })).shoulderWidth, null);
});

test("startFrame is the last frame at the cue with shoulders and a wrist", () => {
  const series = [frame(0.8), frame(0.9), { ...frame(1), leftWristX: null, rightWristX: null }, frame(1.1)];
  assert.equal(startFrame(series, 1).t, 0.9);
});

test("reaction stops when a wrist crosses half a shoulder width", () => {
  // Right wrist starts at 0.55. The line is at 0.60.
  const series = [frame(1), frame(1.2, 0.45, 0.58), frame(1.35, 0.45, 0.62)];
  const r = reaction(series, 1);
  assert.equal(r.time.toFixed(2), "0.35");
  assert.equal(r.direction, "right");
  assert.equal(r.falseStart, false);
});

test("reaction gives the left side", () => {
  assert.equal(reaction([frame(1), frame(1.3, 0.38)], 1).direction, "left");
});

test("reaction under 0.1 seconds is a false start", () => {
  assert.equal(reaction([frame(1), frame(1.05, 0.3)], 1).falseStart, true);
});

test("reaction is null before a wrist crosses a line", () => {
  assert.equal(reaction([frame(1), frame(1.5, 0.47, 0.57)], 1), null);
  assert.equal(reaction([frame(1.5, 0.3)], 1), null);
});

test("averageTime skips false starts and missing moves", () => {
  const trials = [{ time: 0.4 }, { time: 0.05, falseStart: true }, null, { time: 0.5 }];
  assert.equal(averageTime(trials).toFixed(2), "0.45");
  assert.equal(averageTime([null]), null);
});
