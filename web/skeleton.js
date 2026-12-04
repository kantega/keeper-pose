// Draws a pose in the colourful limb style known from OpenPose.

const LIMBS = [
  [11, 12, "#ff0000"],
  [12, 14, "#ff5500"],
  [14, 16, "#ffaa00"],
  [11, 13, "#aaff00"],
  [13, 15, "#55ff00"],
  [12, 24, "#00ff00"],
  [24, 26, "#00ff55"],
  [26, 28, "#00ffaa"],
  [28, 32, "#00ffff"],
  [11, 23, "#00aaff"],
  [23, 25, "#0055ff"],
  [25, 27, "#0000ff"],
  [27, 31, "#5500ff"],
  [23, 24, "#aa00ff"],
];

const MIN_VISIBILITY = 0.5;

function seen(p) {
  return p && (p.visibility ?? 1) >= MIN_VISIBILITY;
}

export function drawPose(ctx, lm, width, height) {
  const scale = Math.max(2, width / 320);
  ctx.lineCap = "round";
  for (const [a, b, colour] of LIMBS) {
    if (!seen(lm[a]) || !seen(lm[b])) continue;
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * width, lm[a].y * height);
    ctx.lineTo(lm[b].x * width, lm[b].y * height);
    ctx.stroke();
  }
  if (seen(lm[0]) && seen(lm[11]) && seen(lm[12])) {
    ctx.strokeStyle = "#ff00aa";
    ctx.beginPath();
    ctx.moveTo(lm[0].x * width, lm[0].y * height);
    ctx.lineTo(((lm[11].x + lm[12].x) / 2) * width, ((lm[11].y + lm[12].y) / 2) * height);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    if (!seen(lm[i])) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * width, lm[i].y * height, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Hip-height curve with optional cue and onset markers. */
export function drawCurve(ctx, series, width, height, marks = {}) {
  ctx.clearRect(0, 0, width, height);
  const pts = series.filter((f) => f.hipY !== null && f.hipY !== undefined);
  if (pts.length < 2) return;
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const span = Math.max(t1 - t0, 0.001);
  const ys = pts.map((f) => f.hipY);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const range = Math.max(hi - lo, 0.02);
  const x = (t) => ((t - t0) / span) * width;
  const y = (v) => 8 + ((v - lo) / range) * (height - 16);

  const line = (t, colour) => {
    if (t === undefined || t < t0 || t > t1) return;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x(t), 0);
    ctx.lineTo(x(t), height);
    ctx.stroke();
  };
  line(marks.cue, "#f49727");
  line(marks.onset, "#06b3c6");

  ctx.strokeStyle = "#ee3a64";
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((f, i) => {
    if (i === 0) ctx.moveTo(x(f.t), y(f.hipY));
    else ctx.lineTo(x(f.t), y(f.hipY));
  });
  ctx.stroke();

  if (marks.lowest) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x(marks.lowest.t), y(marks.lowest.hipY), 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
