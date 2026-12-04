import assert from "node:assert/strict";
import { test } from "node:test";

import {
  averageTime,
  handReaction,
  handStart,
  hipDrop,
  measure,
  reaction,
  startFrame,
} from "../web/metrics.js";

function pose(overrides = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const base = {
    11: { x: 0.45, y: 0.3 },
    12: { x: 0.55, y: 0.3 },
    23: { x: 0.46, y: 0.5 },
    24: { x: 0.54, y: 0.5 },
    27: { x: 0.46, y: 0.9 },
    28: { x: 0.54, y: 0.9 },
  };
  for (const [i, p] of Object.entries({ ...base, ...overrides })) {
    lm[i] = { visibility: 1, ...p };
  }
  return lm;
}

// Standing keeper: shoulders at x 0.5, width 0.1, hips at y 0.5, ankles at 0.9.
function frame(t, shoulderX = 0.5, hipY = 0.5) {
  return { t, shoulderX, shoulderWidth: 0.1, hipY, floorY: 0.9 };
}

test("measure finds the point between the shoulders, hips and the lower ankle", () => {
  const m = measure(pose({ 27: { x: 0.46, y: 0.88 } }));
  assert.equal(m.shoulderX.toFixed(2), "0.50");
  assert.equal(m.shoulderWidth.toFixed(2), "0.10");
  assert.equal(m.hipY.toFixed(2), "0.50");
  assert.equal(m.floorY.toFixed(2), "0.90");
});

test("measure returns null for parts the model cannot see", () => {
  const m = measure(pose({ 11: { x: 0.45, y: 0.3, visibility: 0.1 } }));
  assert.equal(m.shoulderX, null);
  assert.equal(m.shoulderWidth, null);
  assert.notEqual(m.hipY, null);
});

test("startFrame is the last complete frame at the cue", () => {
  const series = [frame(0.8), frame(0.9), { ...frame(1), shoulderX: null }, frame(1.1)];
  assert.equal(startFrame(series, 1).t, 0.9);
});

test("reaction stops when the point crosses half a shoulder width", () => {
  // The line is at 0.5 - 0.05 = 0.45. 0.46 is inside, 0.44 is past it.
  const series = [frame(1), frame(1.2, 0.48), frame(1.3, 0.46), frame(1.4, 0.44)];
  const r = reaction(series, 1);
  assert.equal(r.time.toFixed(2), "0.40");
  assert.equal(r.direction, "left");
  assert.equal(r.falseStart, false);
});

test("reaction gives the right side", () => {
  const r = reaction([frame(1), frame(1.35, 0.56)], 1);
  assert.equal(r.direction, "right");
});

test("reaction under 0.1 seconds is a false start", () => {
  const r = reaction([frame(1), frame(1.05, 0.4)], 1);
  assert.equal(r.falseStart, true);
});

test("reaction is null before the point crosses a line", () => {
  assert.equal(reaction([frame(1), frame(1.5, 0.47)], 1), null);
  assert.equal(reaction([frame(1.5, 0.3)], 1), null);
});

test("hipDrop is the share of the start height the hips sank", () => {
  // Hips 0.4 above the ankles at the cue, lowest 0.1 further down: 25 %.
  const series = [frame(1), frame(1.3, 0.5, 0.55), frame(1.6, 0.5, 0.6), frame(1.9, 0.5, 0.58)];
  assert.equal(hipDrop(series, 1, 3).toFixed(2), "0.25");
});

test("hipDrop ignores frames after the window and clamps to 0..1", () => {
  const series = [frame(1), frame(1.5, 0.5, 0.45), frame(4, 0.5, 0.7)];
  assert.equal(hipDrop(series, 1, 3), 0);
  assert.equal(hipDrop([frame(1), frame(1.5, 0.5, 1.2)], 1, 3), 1);
  assert.equal(hipDrop([frame(1)], 1, 3), null);
});

test("averageTime skips false starts and missing stups", () => {
  const trials = [{ time: 0.4 }, { time: 0.05, falseStart: true }, null, { time: 0.5 }];
  assert.equal(averageTime(trials).toFixed(2), "0.45");
  assert.equal(averageTime([null]), null);
});

// Seated at the PC: shoulders and wrists, no hips or ankles.
function hand(t, leftWristX = 0.45, rightWristX = 0.55) {
  return { t, shoulderX: 0.5, shoulderWidth: 0.1, hipY: null, floorY: null, leftWristX, rightWristX };
}

test("measure gives the wrists", () => {
  const m = measure(pose({ 15: { x: 0.4, y: 0.4 }, 16: { x: 0.6, y: 0.4, visibility: 0.1 } }));
  assert.equal(m.leftWristX, 0.4);
  assert.equal(m.rightWristX, null);
});

test("handStart needs shoulders and one wrist, not hips", () => {
  assert.equal(handStart([hand(1)], 1).t, 1);
  assert.equal(handStart([{ ...hand(1), leftWristX: null, rightWristX: null }], 1), null);
});

test("handReaction stops when a wrist crosses half a shoulder width", () => {
  // Right wrist starts at 0.55. The line is at 0.60.
  const series = [hand(1), hand(1.2, 0.45, 0.58), hand(1.35, 0.45, 0.62)];
  const r = handReaction(series, 1);
  assert.equal(r.time.toFixed(2), "0.35");
  assert.equal(r.direction, "right");
  assert.equal(handReaction([hand(1), hand(1.3, 0.38)], 1).direction, "left");
  assert.equal(handReaction([hand(1), hand(1.05, 0.3)], 1).falseStart, true);
  assert.equal(handReaction([hand(1), hand(1.5, 0.47, 0.57)], 1), null);
});
