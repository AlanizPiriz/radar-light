// Accesorios y reacciones de Ramón (2.0.4). El mismo orden lo usan la app, el paquete Bluetooth y el firmware.
export const ACCESORIOS = ["", "lentes", "navidad", "carnaval", "mate", "lluvia", "celeste", "gaucho"];
export const ACCESORIO_NOMBRE = {
  auto: "Automático (según fecha, hora y clima)", "": "Ninguno (boina sola)",
  lentes: "Lentes de sol", navidad: "Gorro de Navidad", carnaval: "Antifaz de Carnaval", mate: "Con el mate",
  lluvia: "Paraguas", celeste: "Celeste de partido", gaucho: "Gaucho",
};
export const REACCIONES = ["", "duerme", "susto", "zafaste", "cansado"];

/** Domingo de Pascua (algoritmo de Gauss/Meeus) -> Date local. */
export function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
const DIA = 86400000;
/** Semana de Carnaval: desde 10 días antes del lunes de Carnaval hasta el martes. */
export function esCarnaval(date) {
  const p = pascua(date.getFullYear()).getTime(), martes = p - 47 * DIA, desde = p - 58 * DIA;
  const t = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return t >= desde && t <= martes;
}

/**
 * Qué accesorio lleva Ramón. setting: "auto" | "" (ninguno) | una clave de ACCESORIOS.
 * En automático: fecha especial (Navidad 1/12 al 6/1, Carnaval) > lluvia > mate de mañana (6 a 10) > lentes (verano, 11 a 19).
 */
export function elegirAccesorio(date = new Date(), { setting = "auto", lluvia = false } = {}) {
  if (setting !== "auto") return ACCESORIOS.includes(setting) ? setting : "";
  const m = date.getMonth() + 1, d = date.getDate(), h = date.getHours();
  if (m === 12 || (m === 1 && d <= 6)) return "navidad";
  if (esCarnaval(date)) return "carnaval";
  if (lluvia) return "lluvia";
  if (h >= 6 && h < 10) return "mate";
  if (m >= 1 && m <= 3 && h >= 11 && h < 19) return "lentes";
  return "";
}
