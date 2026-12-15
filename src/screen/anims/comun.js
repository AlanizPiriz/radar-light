// Ayudas compartidas por las animaciones nuevas (curiosos, dormilón, felices, robot).
// Se dibujan en un lienzo "virtual" de 160x128 (el tamaño de la pantallita TFT de la luz),
// así en el celular se ven igual que en la luz. Misma línea de tiempo que ojos.js / ojo.js.
export const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const GAZE = [[0,0,0],[900,0,0],[1300,-1,0],[1800,-1,0],[2300,1,0],[2900,1,0],[3200,.6,-.8],[3550,-.6,-.8],[3900,-.65,.6],[4250,.65,.6],[4650,0,0],[6000,0,0]];
export function gaze(t) { for (let i = 1; i < GAZE.length; i++) { const [a, ax, ay] = GAZE[i - 1], [b, bx, by] = GAZE[i]; if (t <= b) { const k = ease((t - a) / (b - a)); return [ax + (bx - ax) * k, ay + (by - ay) * k]; } } return [0, 0]; }
export function lid(t) { if (t < 350) return 0; if (t < 850) return ease((t - 350) / 500); if (t > 2400 && t < 2620) return 1 - Math.sin((t - 2400) / 220 * Math.PI) * .95; if (t < 4900) return 1; if (t < 5400) return 1 - ease((t - 4900) / 500); return 0; }
export const fade = (t) => (t < 300 ? t / 300 : t > 5400 ? Math.max(0, 1 - (t - 5400) / 400) : 1);

/** Crea una animación que dibuja en 160x128 unidades. paint(ctx, t, {cx, cy, a, gx, gy, o}). */
export function anim(key, nombre, paint) {
  return {
    key, nombre, duration: 5800,
    draw(ctx, t, w, h, seed) {
      const k = Math.min(w / 160, h / 128);
      const s = Math.floor(seed * 256), cx = 80 + ((s % 7) - 3) * 3, cy = 64 + ((Math.floor(s / 7) % 5) - 2) * 3;
      const [gx, gy] = gaze(t);
      ctx.save(); ctx.translate((w - 160 * k) / 2, (h - 128 * k) / 2); ctx.scale(k, k);
      ctx.globalAlpha = fade(t);
      paint(ctx, t, { cx, cy, gx, gy, o: lid(t) });
      ctx.restore();
    },
  };
}
export const circle = (ctx, x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
