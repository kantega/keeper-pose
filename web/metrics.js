// Pure measurement functions on MediaPipe pose landmarks.
// Landmarks are normalised: x and y in 0..1, y grows downwards.
//
// One rule, measured from the frame at the moment the ball lights up: the
// clock stops when a wrist is more than half a shoulder width sideways from
// where it was. The side is the way that wrist moved.

export const LM = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
};

export const FALSE_START_S = 0.1;

const MIN_VISIBILITY = 0.5;
const WRISTS = ["leftWristX", "rightWristX"];

function visible(p) {
  return p !== undefined && (p.visibility ?? 1) >= MIN_VISIBILITY;
}

/** Shoulder width and the x of each wrist, or null where the model cannot see. */
export function measure(lm) {
  const ls = lm[LM.leftShoulder];
  const rs = lm[LM.rightShoulder];
  return {
    shoulderWidth: visible(ls) && visible(rs) ? Math.abs(ls.x - rs.x) : null,
    leftWristX: visible(lm[LM.leftWrist]) ? lm[LM.leftWrist].x : null,
    rightWristX: visible(lm[LM.rightWrist]) ? lm[LM.rightWrist].x : null,
  };
}

/** The last frame at or before the cue with shoulders and a wrist. */
export function startFrame(series, cueT) {
  let start = null;
  for (const f of series) {
    const wrist = WRISTS.some((w) => f[w] !== null && f[w] !== undefined);
    if (f.t <= cueT && f.shoulderWidth > 0 && wrist) start = f;
  }
  return start;
}

/**
 * Reaction time in seconds, direction in image coordinates and whether it was
 * too fast to be a reaction to the ball. Null until a wrist crosses its line.
 */
export function reaction(series, cueT) {
  const start = startFrame(series, cueT);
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

/** Mean reaction time of the trials that count: no false start, a move found. */
export function averageTime(trials) {
  const times = trials.filter((r) => r && !r.falseStart).map((r) => r.time);
  if (times.length === 0) return null;
  return times.reduce((s, t) => s + t, 0) / times.length;
}
