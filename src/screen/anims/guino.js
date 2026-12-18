// Guiño: los dos ojos de siempre, pero a mitad de camino uno te guiña.
import { anim } from "./comun.js";
export default anim("guino", "Guiño · pícaro", (ctx, t, { cx, cy, gx, o }) => {
  const guino = t > 2900 && t < 3700 ? Math.sin((t - 2900) / 800 * Math.PI) : 0;
  ctx.fillStyle = "rgb(255,240,215)"; ctx.strokeStyle = "rgb(255,240,215)";
  for (const s of [-1, 1]) {
    const x = cx + s * 30 + gx * 10, y = cy;
    if (s === 1 && guino > 0.5) { // ojo guiñado: un arquito
      ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y + 6, 12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      continue;
    }
    const hh = Math.max(42 * o * (s === 1 ? 1 - guino : 1), 4), ww = 22;
    ctx.beginPath(); ctx.roundRect(x - ww / 2, y - hh / 2, ww, hh, Math.min(ww, hh) / 2); ctx.fill();
  }
});
