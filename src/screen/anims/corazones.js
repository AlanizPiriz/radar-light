// Corazones: dos corazones rosados que laten.
import { anim } from "./comun.js";
export function corazon(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.arc(x - r / 2, y - r / 4, r / 2 + 0.5, 0, 7); ctx.arc(x + r / 2, y - r / 4, r / 2 + 0.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r - 0.5, y - r / 8); ctx.lineTo(x + r + 0.5, y - r / 8); ctx.lineTo(x, y + r); ctx.closePath(); ctx.fill();
}
export default anim("corazones", "Corazones · enamorado", (ctx, t, { cx, cy, gx, o }) => {
  const late = 1 + 0.12 * Math.max(0, Math.sin(t / 140)) * (t % 900 < 400 ? 1 : 0);
  for (const s of [-1, 1]) corazon(ctx, cx + s * 34 + gx * 6, cy + 2, 18 * o * late, "rgb(255,105,160)");
});
