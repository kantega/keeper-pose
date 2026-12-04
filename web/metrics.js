// Pure measurement functions on MediaPipe pose landmarks.
// Landmarks are normalised: x and y in 0..1, y grows downwards.
//
// Three rules, all measured from the frame at the moment the ball lights up:
// - reaction time: time until the point between the shoulders (dive) or a
//   wrist (hand) is more than half a shoulder width sideways from where it was
// - side: which way that point went
// - hip drop: how much lower the hips got, as a share of their height above
//   the ankles

export const LM = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftAnkle: 27,
  rightAnkle: 28,
};

export const FALSE_START_S = 0.1;

const MIN_VISIBILITY = 0.5;

function visible(p) {
  return p !== undefined && (p.visibility ?? 1) >= MIN_VISIBILITY;
}

/**
 * What the rules need from one frame, or null for each part the model cannot
 * see: shoulderX (point between the shoulders), shoulderWidth, hipY (point
 * between the hips), floorY (the lower ankle) and the x of each wrist.
 */
export function measure(lm) {
  const ls = lm[LM.leftShoulder];
  const rs = lm[LM.rightShoulder];
  const lh = lm[LM.leftHip];
  const rh = lm[LM.rightHip];
  const shoulders = visible(ls) && visible(rs);
  const hips = visible(lh) && visible(rh);
  const ankles = [lm[LM.leftAnkle], lm[LM.rightAnkle]].filter(visible);
  return {
    shoulderX: shoulders ? (ls.x + rs.x) / 2 : null,
    shoulderWidth: shoulders ? Math.abs(ls.x - rs.x) : null,
    hipY: hips ? (lh.y + rh.y) / 2 : null,
    floorY: ankles.length ? Math.max(...ankles.map((a) => a.y)) : null,
    leftWristX: visible(lm[LM.leftWrist]) ? lm[LM.leftWrist].x : null,
    rightWristX: visible(lm[LM.rightWrist]) ? lm[LM.rightWrist].x : null,
  };
}

function complete(f) {
  return (
    f.shoulderX !== null &&
    f.shoulderWidth > 0 &&
    f.hipY !== null &&
    f.floorY !== null &&
    f.floorY > f.hipY
  );
}

/** The last frame at or before the cue where all four numbers are seen. */
export function startFrame(series, cueT) {
  let start = null;
  for (const f of series) {
    if (f.t <= cueT && complete(f)) start = f;
  }
  return start;
}

/**
 * Reaction time in seconds, direction in image coordinates and whether it
 * was too fast to be a reaction to the ball. Null until the point between
 * the shoulders has crossed a line.
 */
export function reaction(series, cueT) {
  const start = startFrame(series, cueT);
  if (!start) return null;
  const limit = start.shoulderWidth / 2;
  const moved = series.find(
    (f) =>
      f.t > cueT &&
      f.shoulderX !== null &&
      Math.abs(f.shoulderX - start.shoulderX) > limit,
  );
  if (!moved) return null;
  const time = moved.t - cueT;
  return {
    time,
    direction: moved.shoulderX < start.shoulderX ? "left" : "right",
    falseStart: time < FALSE_START_S,
  };
}

/**
 * How much the hips sank between the cue and `toT`:
 * (lowest hip − hip at the cue) / (ankles at the cue − hip at the cue),
 * clamped to 0..1. Null without a start frame or later hip points.
 */
export function hipDrop(series, cueT, toT) {
  const start = startFrame(series, cueT);
  if (!start) return null;
  const later = series.filter((f) => f.t > cueT && f.t <= toT && f.hipY !== null);
  if (later.length === 0) return null;
  const lowest = Math.max(...later.map((f) => f.hipY));
  const share = (lowest - start.hipY) / (start.floorY - start.hipY);
  return Math.min(1, Math.max(0, share));
}

/** Mean reaction time of the trials that count: no false start, a stup found. */
export function averageTime(trials) {
  const times = trials.filter((r) => r && !r.falseStart).map((r) => r.time);
  if (times.length === 0) return null;
  return times.reduce((s, t) => s + t, 0) / times.length;
}

const WRISTS = ["leftWristX", "rightWristX"];

/** Hand mode: the last frame at or before the cue with shoulders and a wrist. */
export function handStart(series, cueT) {
  let start = null;
  for (const f of series) {
    const wrist = WRISTS.some((w) => f[w] !== null && f[w] !== undefined);
    if (f.t <= cueT && f.shoulderWidth > 0 && wrist) start = f;
  }
  return start;
}

/**
 * Hand mode: the same rule as the dive, on the wrists. The clock stops when
 * either wrist is more than half a shoulder width sideways from its start.
 */
export function handReaction(series, cueT) {
  const start = handStart(series, cueT);
  if (!start) return null;
  const limit = start.shoulderWidth / 2;
  for (const f of series) {
    if (f.t <= cueT) continue;
    for (const w of WRISTS) {
      if (start[w] === null || f[w] === null || f[w] === undefined) continue;
      if (Math.abs(f[w] - start[w]) <= limit) continue;
      const time = f.t - cueT;
      return {
        time,
        direction: f[w] < start[w] ? "left" : "right",
        falseStart: time < FALSE_START_S,
      };
    }
  }
  return null;
}
