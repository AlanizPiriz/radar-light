// Ojos "curiosos": blancos redondos con pupila que mira para todos lados (igual que en la luz con pantalla).
import { anim, circle } from "./comun.js";
export default anim("curiosos", "Curiosos · blancos", (ctx, t, { cx, cy, gx, gy, o }) => {
  const R = 25;
  for (const s of [-1, 1]) {
    const ex = cx + s * 36 + gx * 4, ey = cy + gy * 4;
    circle(ctx, ex, ey, R, "#fff");
    const px = ex + gx * 12, py = ey + gy * 10;
    circle(ctx, px, py, 11, "#141828");
    circle(ctx, px - 4, py - 4, 3, "#fff");
    const tapa = (2 * R + 3) * (1 - o);
    if (tapa > 0) {
      ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = "#000"; ctx.fillRect(ex - R - 2, ey - R - 2, 2 * R + 5, tapa); ctx.restore();
      if (o < .97) { ctx.fillStyle = "#8c8c96"; ctx.fillRect(ex - R + 4, ey - R - 2 + tapa, 2 * R - 7, 2); }
    }
  }
});
