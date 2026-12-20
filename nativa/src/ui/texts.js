// Textos que dependen del estado (los mismos que la web).
import { formatDistance } from "../../../src/core/geo.js";

export function heroTexts(E) {
  const S = E.S, { state, radar: r } = E.alert;
  if (!E.current) {
    const d = E.gps === "denied" ? "Sin permiso de ubicación" : E.gps === "wait" ? "Buscando señal de GPS…" : "GPS en pausa";
    return { title: "EN ESPERA", desc: d, pill: "" };
  }
  if (!r) return { title: "EN ESPERA", desc: `Sin radares adelante a menos de ${formatDistance(S.greenRange)}`, pill: `Avisa a ${formatDistance(S.greenRange)} del radar` };
  const ok = r.note ? "Venís bien · " + r.note : "Venís bien";
  const bySpeed = S.alertMode === "speed" && r.limit != null && E.current.speedKmh != null;
  if (state === "red") return { title: bySpeed ? "TE PASASTE DEL LÍMITE" : "VELOCIDAD ALTA", desc: "Reducí la velocidad de forma segura", pill: "ROJO · alerta preventiva" };
  if (state === "orange") return { title: bySpeed ? "CERCA DEL LÍMITE" : "RADAR PRÓXIMO", desc: bySpeed ? "Radar adelante · cuidá la velocidad" : ok, pill: bySpeed ? `NARANJA · a ${S.yellowMargin} km/h del límite` : `NARANJA · ${S.orangeRange} m` };
  return { title: "RADAR ADELANTE", desc: ok, pill: bySpeed ? "VERDE · vas bien" : `VERDE · ${S.greenRange} m` };
}
export const kindText = (r) => !r ? "Sin radares adelante" : (r.type === "mobile" ? "Radar móvil o control" : "Radar fijo") + (r.heading == null ? " · sentido ?" : "");
export const gpsText = (E) => E.gps === "on" ? `GPS ±${Math.round(E.gpsAcc ?? 0)} m` : E.gps === "wait" ? "Buscando GPS" : E.gps === "denied" ? "Sin permiso" : "GPS apagado";
export const lightText = (st, known) => ({ on: "Luz", connecting: "Conectando…", searching: "Buscando luz…", lost: known ? "Reconectando…" : "Buscando…", "bt-off": "Bluetooth apagado" })[st] || "Conectar luz";
