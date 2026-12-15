// Ojos "felices": dos arquitos amarillos contentos que saltan, con cachetes.
import { anim, circle } from "./comun.js";
export default anim("felices", "Felices · amarillos", (ctx, t, { cx, cy, gx, o }) => {
  const salto = t > 900 && t < 4600 ? Math.abs(Math.sin(t / 260)) * -6 : 0;
  for (const s of [-1, 1]) {
    const ex = cx + s * 34 + gx * 8, ey = cy + 8 + salto, medio = o * Math.PI / 2;
    if (medio > 0.01) {
      ctx.strokeStyle = "rgb(255,214,10)"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(ex, ey, 18, -Math.PI / 2 - medio, -Math.PI / 2 + medio); ctx.stroke();
    }
    if (o > .5) circle(ctx, ex + s * 10, ey + 14, 6, "rgba(255,90,120,.8)");
  }
});
