// Sorpresa: ojos redondos que se agrandan de golpe con un "!" amarillo.
import { anim, circle, ease } from "./comun.js";
export default anim("sorpresa", "Sorpresa · ¡epa!", (ctx, t, { cx, cy, gx, gy, o }) => {
  const susto = t > 2000 && t < 3600 ? ease((t - 2000) / 150) * (1 - ease((t - 3300) / 300)) : 0;
  const R = 20 + susto * 6, pr = 9 - susto * 4;
  for (const s of [-1, 1]) {
    const ex = cx + s * 36, ey = cy + 4;
    ctx.save(); ctx.beginPath(); ctx.rect(ex - R - 2, ey - R * o - 1, 2 * R + 4, 2 * R * o + 2); ctx.clip();
    circle(ctx, ex, ey, R, "#fff");
    circle(ctx, ex + gx * (R - pr - 3) * (1 - susto), ey + gy * (R - pr - 3) * (1 - susto), pr, "rgb(20,24,40)");
    ctx.restore();
  }
  if (susto > 0.2) { ctx.fillStyle = "#FFB800"; ctx.font = "bold 26px sans-serif"; ctx.textAlign = "center"; ctx.fillText("!", cx, cy - 26); }
});
