// Ojos "dormilón": medio cerrados, se le cierran y se despierta de golpe, con dos "z" que suben.
import { anim, ease } from "./comun.js";
export default anim("dormilon", "Dormilón · con zzz", (ctx, t, { cx, cy, gx, o }) => {
  const R = 22, c = "rgb(255,225,170)";
  const abre = o * (t < 2500 ? .42 + .04 * Math.sin(t / 300) : t < 3300 ? .42 * (1 - ease((t - 2500) / 800)) : t < 3500 ? .75 : .42);
  for (const s of [-1, 1]) {
    const ex = cx + s * 34 + gx * 3, ey = cy - 6, tapa = (2 * R + 2) * (1 - abre);
    ctx.save(); ctx.beginPath(); ctx.rect(ex - R - 2, ey - R - 2 + tapa, 2 * R + 5, 2 * R + 5); ctx.clip();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ex, ey, R, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = c; ctx.fillRect(ex - R + 1, ey - R - 2 + tapa, 2 * R - 1, 3);
  }
  const a0 = ctx.globalAlpha;
  for (let i = 0; i < 2; i++) {
    const k = (t / 1800 + i * .5) % 1;
    ctx.globalAlpha = a0 * (k < .2 ? k / .2 : 1 - (k - .2) / .8);
    ctx.fillStyle = "rgb(150,170,255)"; ctx.font = `bold ${i ? 13 : 17}px sans-serif`;
    ctx.fillText("z", cx + 52 + k * 14, cy - 18 - k * 34);
  }
  ctx.globalAlpha = a0;
});
