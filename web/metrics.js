// Pure measurement functions on MediaPipe pose landmarks.
// Landmarks are normalised: x and y in 0..1, y grows downwards.

export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
};

const MIN_VISIBILITY = 0.5;

function visible(p) {
  return p !== undefined && (p.visibility ?? 1) >= MIN_VISIBILITY;
}

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle ABC in degrees, with B as the vertex. */
export function angleDeg(a, b, c) {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const len = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (len === 0) return null;
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y) / len));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Mean knee angle over the visible legs. 180 is a straight leg. */
export function kneeAngle(lm) {
  const legs = [
    [LM.leftHip, LM.leftKnee, LM.leftAnkle],
    [LM.rightHip, LM.rightKnee, LM.rightAnkle],
  ];
  const angles = legs
    .filter((ids) => ids.every((i) => visible(lm[i])))
    .map(([h, k, a]) => angleDeg(lm[h], lm[k], lm[a]))
    .filter((v) => v !== null);
  if (angles.length === 0) return null;
  return angles.reduce((s, v) => s + v, 0) / angles.length;
}

/** Centre of the torso (shoulders and hips), or null if not visible. */
export function torsoCentre(lm) {
  const ids = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip];
  if (!ids.every((i) => visible(lm[i]))) return null;
  const s = mid(lm[LM.leftShoulder], lm[LM.rightShoulder]);
  const h = mid(lm[LM.leftHip], lm[LM.rightHip]);
  return { x: (s.x + h.x) / 2, y: (s.y + h.y) / 2, size: dist(s, h) };
}

/** Hip centre height as y (larger is lower in the image). */
export function hipY(lm) {
  if (!visible(lm[LM.leftHip]) || !visible(lm[LM.rightHip])) return null;
  return mid(lm[LM.leftHip], lm[LM.rightHip]).y;
}

/**
 * First movement after a cue.
 *
 * series: [{ t: seconds, centre: {x, y, size} | null }]
 * Baseline is the mean torso position in the window before the cue.
 * Movement starts when the torso has moved more than `threshold` torso
 * lengths, or three times the baseline jitter if that is larger. Jitter above
 * twice the threshold means the keeper was already moving.
 *
 * Returns { onset: seconds after cue, direction: "left" | "right" } or null.
 * Direction is in image coordinates as displayed. Movement that starts
 * before the cue, or sooner than `minReaction` after it, is flagged as
 * { falseStart: true }, the same 100 ms limit athletics uses.
 */
export function movementOnset(series, cueT, opts = {}) {
  const baselineS = opts.baselineS ?? 0.3;
  const threshold = opts.threshold ?? 0.08;
  const minReaction = opts.minReaction ?? 0.1;
  const base = series.filter(
    (f) => f.centre && f.t >= cueT - baselineS && f.t <= cueT,
  );
  if (base.length < 3) return null;
  const bx = base.reduce((s, f) => s + f.centre.x, 0) / base.length;
  const by = base.reduce((s, f) => s + f.centre.y, 0) / base.length;
  const size = base.reduce((s, f) => s + f.centre.size, 0) / base.length;
  if (size === 0) return null;
  const jitter = Math.max(
    ...base.map((f) => Math.hypot(f.centre.x - bx, f.centre.y - by) / size),
  );
  if (jitter > 2 * threshold) return { falseStart: true };
  const limit = Math.max(threshold, 3 * jitter);
  const moved = series.find(
    (f) =>
      f.centre &&
      f.t > cueT &&
      Math.hypot(f.centre.x - bx, f.centre.y - by) / size > limit,
  );
  if (!moved) return null;
  if (moved.t - cueT < minReaction) return { falseStart: true };
  return {
    onset: moved.t - cueT,
    direction: moved.centre.x < bx ? "left" : "right",
  };
}

/** Frame with the lowest hip centre between two times. */
export function lowestPoint(series, fromT, toT) {
  let best = null;
  for (const f of series) {
    if (f.hipY === null || f.hipY === undefined) continue;
    if (f.t < fromT || f.t > toT) continue;
    if (best === null || f.hipY > best.hipY) best = f;
  }
  return best;
}
