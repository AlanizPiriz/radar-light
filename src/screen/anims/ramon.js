// Ramón: la cara del logo (boina, ojos y bigote amarillo). Mira para los costados, parpadea y mueve el bigote.
import { anim } from "./comun.js";
import { GORRA, BRILLO, VISERA, BIGOTE, OJOS } from "./ramon-forma.js";
import { extras, dibujar } from "./accesorios.js";

// Accesorio y reacción actuales (2.0.4). La app los cambia con setExtras().
export const EXTRAS = { acc: "", reac: "" };
export function setExtras(x) { EXTRAS.acc = x?.acc || ""; EXTRAS.reac = x?.reac || ""; }

const ESC = 0.17;  // unidades de logo -> unidades de la pantallita (160x128)
function poly(ctx, p, x0, y0, k, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < p.length; i += 2) ctx[i ? "lineTo" : "moveTo"](x0 + p[i] * k, y0 + p[i + 1] * k);
  ctx.closePath(); ctx.fill();
}
/** Dibuja la cara de Ramón centrada en (cx, cy). ojo = color de los ojos. acc / reac = accesorio y reacción (accesorios.js). */
export function caraRamon(ctx, cx, cy, k, { gx = 0, gy = 0, o = 1, bigote = 0, ojo = "#FFF1DC", acc = EXTRAS.acc, reac = EXTRAS.reac } = {}) {
  const X = extras(acc, reac);
  cy += X.dy * k; k *= X.k;
  if (X.o != null) o = X.o;
  dibujar(ctx, X.back, cx, cy, k);
  if (!X.hideCap) {
    const gorraY = cy - Math.abs(gx) * 1.5 + X.capLift * k;
    poly(ctx, GORRA, cx, gorraY, k, "#76767E");
    poly(ctx, BRILLO, cx, gorraY, k, "#89898F");
    poly(ctx, VISERA, cx, gorraY, k, "#4A4A52");
  }
  if (!X.hideEyes) OJOS.forEach(([x, y, w, h], i) => {
    const lado = i ? 1 : -1, cerca = Math.sign(gx) === lado ? 1 + 0.12 * Math.abs(gx) : 1 - 0.08 * Math.abs(gx);
    const ww = w * k * cerca * X.eye, hh = Math.max(h * k * o * cerca * X.eye, ww * 0.18);
    const ex = cx + x * k + gx * 8, ey = cy + y * k + gy * 6;
    ctx.fillStyle = ojo; ctx.shadowColor = ojo; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.roundRect(ex - ww / 2, ey - hh / 2, ww, hh, Math.min(ww, hh) / 2); ctx.fill();
    ctx.shadowBlur = 0;
  });
  ctx.save(); ctx.translate(cx, cy + 300 * k - bigote * 2); ctx.scale(1 + bigote * 0.06, 1 - bigote * 0.1); ctx.translate(-cx, -(cy + 300 * k));
  poly(ctx, BIGOTE, cx, cy, k, "#FFB800");
  ctx.restore();
  dibujar(ctx, X.front, cx, cy, k);
}
// el bigote se mueve dos veces, como cuando Ramón te habla
export const bigoteEn = (t) => (t > 3000 && t < 3700 ? Math.abs(Math.sin((t - 3000) / 700 * Math.PI * 2)) : 0);

export default anim("ramon", "Ramón · con boina y bigote", (ctx, t, { cx, cy, gx, gy, o }) => {
  caraRamon(ctx, cx, cy + 2, ESC, { gx, gy, o, bigote: bigoteEn(t) });
});
