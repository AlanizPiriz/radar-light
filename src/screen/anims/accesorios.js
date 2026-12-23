// Accesorios y reacciones de Ramón (2.0.4), en "unidades de logo" (centro de la cara = 0,0, igual que ramon-forma.js).
// Se dibujan con figuras simples para que el firmware use EXACTAMENTE los mismos números:
// tools/gen-accesorios-h.mjs arma firmware/radar_light_pantalla/accesorios.h a partir de este archivo.
//   ["rr", x, y, ancho, alto, radio, color]   rectángulo redondeado
//   ["c",  x, y, radio, color]                círculo
//   ["t",  x1, y1, x2, y2, x3, y3, color]     triángulo
//   ["l",  x1, y1, x2, y2, grosor, color]     línea gruesa
//   ["p",  [x, y, x, y, ...], color]           polígono
// Cada uno: back (antes de la cara), front (después), y opciones: hideCap, hideEyes, eye (escala de ojos),
// k y dy (achicar y bajar la cara para que entre algo arriba), o (párpado fijo), capLift (salto de la boina).
const elipseArriba = (cx, cy, rx, ry, n = 14) => { const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI; p.push(Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a))); } return p; };
const MARCO = "#2C2C30", CRISTAL = "#111114", REFLEJO = "#7A5A10", ROJO = "#E0242B", BLANCO = "#F4F1EA";
const Z = (x, y, s, c) => [["l", x, y, x + s, y, 12, c], ["l", x + s, y, x, y + s, 12, c], ["l", x, y + s, x + s, y + s, 12, c]];

export const ACC = {
  lentes: { hideEyes: true, front: [
    ["l", -215, 0, -300, -25, 22, MARCO], ["l", 205, 0, 300, -25, 22, MARCO],
    ["rr", -225, -45, 200, 140, 55, MARCO], ["rr", -213, -33, 176, 116, 45, CRISTAL],
    ["rr", -5, -45, 200, 140, 55, MARCO], ["rr", 7, -33, 176, 116, 45, CRISTAL],
    ["l", -30, -15, 0, -15, 18, MARCO],
    ["t", -190, -20, -140, -20, -175, 30, REFLEJO], ["t", 30, -20, 80, -20, 45, 30, REFLEJO],
  ] },
  navidad: { hideCap: true, back: [
    ["p", [-290, -100, -230, -260, -80, -335, 80, -340, 220, -290, 320, -190, 300, -150, 250, -100], ROJO],
    ["rr", -320, -140, 620, 80, 40, BLANCO], ["c", 320, -165, 42, BLANCO],
  ] },
  carnaval: { eye: 0.75, back: [
    ["rr", -245, -75, 480, 170, 80, "#8E3BD6"],
    ["c", -200, -40, 9, "#FFB800"], ["c", -150, -62, 9, "#30D158"], ["c", -40, -60, 9, "#FF3B30"], ["c", 30, -60, 9, "#FFB800"],
    ["c", 140, -62, 9, "#30D158"], ["c", 200, -40, 9, "#FF3B30"], ["c", -215, 40, 9, "#FFFFFF"], ["c", 205, 40, 9, "#FFB800"],
  ], front: [["t", 210, -60, 300, -200, 250, -50, "#FFB800"], ["t", 220, -40, 330, -120, 260, -20, "#FF3B30"]] },
  mate: { front: [
    ["l", 320, 170, 370, 60, 12, "#C0C0C8"],
    ["rr", 240, 170, 130, 130, 45, "#8B5A2B"], ["rr", 236, 160, 138, 30, 15, "#5C3A1A"], ["rr", 250, 165, 110, 18, 9, "#3E7B2E"],
    ["rr", 244, 215, 122, 12, 4, "#C9A227"],
  ] },
  lluvia: { k: 0.85, dy: 40, back: [["p", elipseArriba(0, -290, 330, 150), "#2E7BFF"], ["l", 0, -440, 0, -475, 14, "#CCCCCC"]], front: [
    ["l", -360, -120, -372, -70, 10, "#6FB2FF"], ["l", -330, 40, -342, 90, 10, "#6FB2FF"], ["l", -370, 200, -382, 250, 10, "#6FB2FF"],
    ["l", 350, -110, 338, -60, 10, "#6FB2FF"], ["l", 330, 60, 318, 110, 10, "#6FB2FF"], ["l", 370, 210, 358, 260, 10, "#6FB2FF"],
  ] },
  celeste: { hideCap: true, back: [
    // sombrero como el del gaucho, todo celeste, con el sol de la bandera
    ["rr", -180, -320, 360, 210, 30, "#6CACE4"], ["rr", -180, -160, 360, 30, 0, "#4F8FC9"], ["rr", -390, -130, 780, 55, 27, "#5FA2DA"],
    ["c", 0, -240, 30, "#FFB800"],
  ] },
  gaucho: { hideCap: true, back: [
    ["rr", -180, -320, 360, 210, 30, "#2A2018"], ["rr", -180, -160, 360, 30, 0, "#8B1E1E"], ["rr", -390, -130, 780, 55, 27, "#3A2C20"],
    ["t", -150, 280, 150, 280, 0, 335, "#C8102E"],
  ] },
};

export const REAC = {
  duerme: { o: 0.06, front: [...Z(230, -10, 50, "#FFB800"), ...Z(300, -130, 80, "#FFB800")] },
  susto: { capLift: -60, hideEyes: true, front: [
    ["c", -120, 20, 80, "#FFF1DC"], ["c", 81, 25, 70, "#FFF1DC"], ["c", -120, 20, 22, "#0C0C0E"], ["c", 81, 25, 20, "#0C0C0E"],
    ["l", -330, -60, -390, -110, 16, "#FF9F0A"], ["l", -340, 40, -410, 40, 16, "#FF9F0A"], ["l", 330, -60, 390, -110, 16, "#FF9F0A"], ["l", 340, 40, 410, 40, 16, "#FF9F0A"],
  ] },
  zafaste: { hideEyes: true, front: [
    ["c", -120, 40, 70, "#30D158"], ["c", -120, 75, 70, "#000000"], ["c", 81, 45, 60, "#30D158"], ["c", 81, 75, 60, "#000000"],
    ["rr", -330, -200, 30, 16, 4, "#FFB800"], ["rr", -360, -50, 30, 16, 4, "#30D158"], ["rr", 340, -180, 30, 16, 4, "#FF3B30"], ["rr", 370, -40, 30, 16, 4, "#2E7BFF"],
    ["rr", -300, 120, 30, 16, 4, "#FF3B30"], ["rr", 330, 130, 30, 16, 4, "#FFB800"], ["rr", -380, 230, 30, 16, 4, "#2E7BFF"], ["rr", 380, 240, 30, 16, 4, "#30D158"],
  ] },
  cansado: { o: 0.45, front: [
    ["l", -175, -20, -65, -28, 14, "#8E8E96"], ["l", 38, -14, 124, -20, 14, "#8E8E96"],
    ["c", 370, 240, 28, "#F4F1EA"], ["c", 370, 240, 14, "#000000"], ["rr", 250, 190, 110, 110, 12, "#F4F1EA"],
  ] },
};

/** Combina accesorio + reacción. Con una reacción se sacan los lentes / el antifaz (tapan los ojos). Mismo criterio en el firmware. */
export function extras(acc, reac) {
  const R = REAC[reac] || null;
  let A = ACC[acc] || null;
  if (R && (acc === "lentes" || acc === "carnaval")) A = null;
  if (reac === "cansado" && acc === "mate") A = null; // ya tiene el café
  const a = A || {}, r = R || {};
  return {
    hideCap: !!(a.hideCap), hideEyes: !!(a.hideEyes || r.hideEyes), eye: a.eye || 1, k: a.k || 1, dy: a.dy || 0,
    o: r.o, capLift: r.capLift || 0, back: a.back || [], front: [...(a.front || []), ...(r.front || [])],
  };
}

/** Dibuja figuras en un canvas 2D. (cx, cy) = centro de la cara en el lienzo, k = escala. */
export function dibujar(ctx, prims, cx, cy, k) {
  for (const p of prims) {
    const t = p[0], col = p[p.length - 1];
    ctx.fillStyle = col; ctx.strokeStyle = col;
    if (t === "rr") { ctx.beginPath(); ctx.roundRect(cx + p[1] * k, cy + p[2] * k, p[3] * k, p[4] * k, p[5] * k); ctx.fill(); }
    else if (t === "c") { ctx.beginPath(); ctx.arc(cx + p[1] * k, cy + p[2] * k, p[3] * k, 0, 7); ctx.fill(); }
    else if (t === "t") { ctx.beginPath(); ctx.moveTo(cx + p[1] * k, cy + p[2] * k); ctx.lineTo(cx + p[3] * k, cy + p[4] * k); ctx.lineTo(cx + p[5] * k, cy + p[6] * k); ctx.closePath(); ctx.fill(); }
    else if (t === "l") { ctx.lineWidth = Math.max(1, p[5] * k); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + p[1] * k, cy + p[2] * k); ctx.lineTo(cx + p[3] * k, cy + p[4] * k); ctx.stroke(); }
    else if (t === "p") { const q = p[1]; ctx.beginPath(); for (let i = 0; i < q.length; i += 2) ctx[i ? "lineTo" : "moveTo"](cx + q[i] * k, cy + q[i + 1] * k); ctx.closePath(); ctx.fill(); }
  }
}
