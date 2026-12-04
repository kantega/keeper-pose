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

/**
 * The two orange lines half a shoulder width out from `guide`, the coral
 * line at the hip height of `guide`, and dots on the current point between
 * the shoulders and between the hips.
 */
export function drawGuides(ctx, lm, guide, width, height) {
  const scale = Math.max(2, width / 320);
  if (guide) {
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeStyle = "#f49727";
    for (const side of [-1, 1]) {
      const x = (guide.shoulderX + (side * guide.shoulderWidth) / 2) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    ctx.strokeStyle = "#ee3a64";
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(0, guide.hipY * height);
    ctx.lineTo(width, guide.hipY * height);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const dot = (a, b, colour) => {
    if (!seen(lm[a]) || !seen(lm[b])) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(((lm[a].x + lm[b].x) / 2) * width, ((lm[a].y + lm[b].y) / 2) * height, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(11, 12, "#06b3c6");
  dot(23, 24, "#ee3a64");
}

/**
 * Hand mode: a short orange line half a shoulder width out on each side of
 * each wrist in `guide`, and a turquoise dot on each wrist now.
 */
export function drawHandGuides(ctx, lm, guide, width, height) {
  const scale = Math.max(2, width / 320);
  const wrists = [
    [15, "leftWristX"],
    [16, "rightWristX"],
  ];
  for (const [i, key] of wrists) {
    if (!seen(lm[i])) continue;
    const y = lm[i].y * height;
    if (guide && guide[key] !== null && guide[key] !== undefined) {
      ctx.strokeStyle = "#f49727";
      ctx.lineWidth = 1.5 * scale;
      for (const side of [-1, 1]) {
        const x = (guide[key] + (side * guide.shoulderWidth) / 2) * width;
        ctx.beginPath();
        ctx.moveTo(x, y - 25 * scale);
        ctx.lineTo(x, y + 25 * scale);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#06b3c6";
    ctx.beginPath();
    ctx.arc(lm[i].x * width, y, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
