// Fumanchero: ojos caídos y medio rojos, que miran lento, con el faso y el humo.
import { anim, circle } from "./comun.js";
const VENAS = [[0.2, 0.9], [2.9, 2.3], [0.7, 1.3], [2.4, 1.9]]; // ángulos (desde, hasta) de las venitas
export default anim("fumanchero", "Fumanchero · relajado", (ctx, t, { cx, cy, gx, gy, o }) => {
  const R = 20, abre = o * (0.42 + 0.05 * Math.sin(t / 700));
  for (const s of [-1, 1]) {
    const ex = cx + s * 34, ey = cy + 4;
    circle(ctx, ex, ey + 3, R + 3, "rgb(75,40,85)");                    // ojeras
    circle(ctx, ex, ey, R, "rgb(255,222,222)");
    ctx.strokeStyle = "rgb(230,60,70)"; ctx.lineWidth = 2;
    for (const [a, b] of VENAS) { ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * R, ey + Math.sin(a) * R); ctx.lineTo(ex + Math.cos(b) * R * 0.5, ey + Math.sin(b) * R * 0.5); ctx.stroke(); }
    circle(ctx, ex + gx * 6, ey + 7 + gy * 2, 9, "rgb(40,30,25)");
    circle(ctx, ex + gx * 6 - 3, ey + 4 + gy * 2, 2.5, "rgba(255,255,255,.8)");
    const tapa = 2 * R * (1 - abre);                                   // párpado pesado
    ctx.fillStyle = "#000"; ctx.fillRect(ex - R - 4, ey - R - 4, 2 * R + 8, tapa + 4);
    ctx.fillStyle = "rgb(200,150,140)"; ctx.fillRect(ex - R + 2, ey - R + tapa - 1, 2 * R - 4, 3);
  }
  // el faso: de la boca (abajo al medio) hacia la derecha, con la brasa que se prende en cada pitada
  const bx = cx + 16, by = cy + 49, px = cx + 58, py = cy + 39;
  ctx.fillStyle = "rgb(245,240,225)"; ctx.beginPath();
  ctx.moveTo(bx - 5, by - 3); ctx.lineTo(bx, by - 2); ctx.lineTo(px, py - 3.5); ctx.lineTo(px, py + 3.5); ctx.lineTo(bx, by + 2); ctx.lineTo(bx - 4, by + 3); ctx.closePath(); ctx.fill();
  const pitada = t % 2600 < 700 ? Math.sin((t % 2600) / 700 * Math.PI) : 0;
  circle(ctx, px + 1, py, 4, `rgb(255,${Math.round(90 + 110 * pitada)},20)`);
  circle(ctx, px + 1, py, 2, `rgb(255,${Math.round(200 + 55 * pitada)},${Math.round(120 * pitada)})`);
  for (let i = 0; i < 3; i++) {                                        // humo que sale de la punta
    const k = (t / 2600 + i / 3) % 1, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
    circle(ctx, px + 2 + k * 10 + Math.sin(k * 6 + i) * 4, py - 6 - k * 60, 3 + k * 9, `rgba(200,200,210,${(0.7 * a).toFixed(2)})`);
  }
});
