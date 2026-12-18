// Pícaros: ojos con el párpado de arriba en diagonal, miran de reojo de un lado al otro.
import { anim } from "./comun.js";
export default anim("picaros", "Pícaros · de reojo", (ctx, t, { cx, cy, gx, gy, o }) => {
  for (const s of [-1, 1]) {
    const ex = cx + s * 30 + gx * 12, ey = cy + 4, ww = 26, hh = Math.max(36 * o, 4);
    ctx.fillStyle = "rgb(255,240,215)";
    ctx.beginPath(); ctx.roundRect(ex - ww / 2, ey - hh / 2, ww, hh, Math.min(ww, hh) / 2); ctx.fill();
    // párpado en diagonal: más bajo del lado de adentro
    ctx.fillStyle = "#000"; ctx.beginPath();
    ctx.moveTo(ex - ww, ey - hh / 2 - 2); ctx.lineTo(ex + ww, ey - hh / 2 - 2);
    ctx.lineTo(ex + ww, ey - hh / 2 + (s < 0 ? 16 : 2) * o); ctx.lineTo(ex - ww, ey - hh / 2 + (s < 0 ? 2 : 16) * o); ctx.closePath(); ctx.fill();
  }
});
