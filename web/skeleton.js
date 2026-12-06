// Draws shoulders and arms in the colourful limb style known from OpenPose.

// Shoulders and arms only: the test is taken seated at the PC.
const LIMBS = [
  [11, 12, "#ff0000"],
  [12, 14, "#ff5500"],
  [14, 16, "#ffaa00"],
  [11, 13, "#aaff00"],
  [13, 15, "#55ff00"],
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
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  for (const i of [11, 12, 13, 14, 15, 16]) {
    if (!seen(lm[i])) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * width, lm[i].y * height, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * A short orange line half a shoulder width out on each side of each wrist in
 * `guide`, and a turquoise dot on each wrist now.
 */
export function drawGuides(ctx, lm, guide, width, height) {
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
