// Ojos "robot": dos pantallitas celestes con líneas y un barrido brillante.
import { anim } from "./comun.js";
export default anim("robot", "Robot · celestes", (ctx, t, { cx, cy, gx, gy, o }) => {
  const barrido = Math.floor(t / 12) % 60;
  for (const s of [-1, 1]) {
    const w = 42, h = Math.max(26 * o, 2), x0 = cx + s * 32 + gx * 10 - w / 2, y0 = cy + gy * 12 - h / 2;
    ctx.fillStyle = "rgb(0,210,255)"; ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = "#000"; for (let y = y0 + 2; y < y0 + h; y += 3) ctx.fillRect(x0, y, w, 1);
    if (h > 6 && barrido < h) { ctx.fillStyle = "rgb(190,245,255)"; ctx.fillRect(x0, y0 + barrido, w, 1); }
    ctx.strokeStyle = "rgb(0,90,120)"; ctx.lineWidth = 1; ctx.strokeRect(x0 - 2.5, y0 - 2.5, w + 5, h + 5);
  }
});
