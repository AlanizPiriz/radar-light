const $ = id => document.getElementById(id);
const STORAGE = "radarlight-radars-v1";
const RADIUS_M = 300;
const MOBILE_TTL_MS = 24 * 60 * 60 * 1000;
let current = null, watchId = null, radars = loadRadars();

function loadRadars() {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE) || "[]");
    const now = Date.now();
    const valid = items.filter(r => r.type !== "mobile" || (now - r.createdAt) < MOBILE_TTL_MS);
    localStorage.setItem(STORAGE, JSON.stringify(valid));
    return valid;
  } catch { return []; }
}
function save() { localStorage.setItem(STORAGE, JSON.stringify(radars)); renderRadars(); }
function distance(a,b) {
  const R=6371000, rad=x=>x*Math.PI/180;
  const dLat=rad(b.lat-a.lat), dLon=rad(b.lon-a.lon);
  const x=Math.sin(dLat/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
  return 2*R*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
}
function fmtDist(m) { return m < 1000 ? `${Math.round(m)} m` : `${(m/1000).toFixed(1)} km`; }
function renderRadars() {
  $("count").textContent = `(${radars.length})`;
  if (!radars.length) { $("radars").innerHTML = '<p class="hint">Todavía no agregaste radares.</p>'; return; }
  $("radars").innerHTML = "";
  radars.forEach(r => {
    const el = document.createElement("div"); el.className="radar";
    const left = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = r.type === "fixed" ? "Radar fijo" : "Radar móvil";
    const small = document.createElement("small");
    const age = r.type === "mobile" ? ` · vence ${new Date(r.createdAt + MOBILE_TTL_MS).toLocaleString()}` : "";
    small.textContent = `${r.limit} km/h · ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}${r.note ? " · "+r.note : ""}${age}`;
    left.append(strong,small);
    const del=document.createElement("button"); del.className="danger"; del.textContent="Eliminar";
    del.addEventListener("click",()=>{radars=radars.filter(x=>x.id!==r.id);save();evaluate();});
    el.append(left,del); $("radars").append(el);
  });
}
function setState(state, title, desc) {
  $("hero").className = "hero" + (state ? " "+state : "");
  $("status").textContent=title; $("description").textContent=desc;
}
function evaluate() {
  if (!current) return;
  let nearest=null, nearestDist=Infinity;
  for (const r of radars) {
    const d=distance(current,r);
    if (d<nearestDist) { nearest=r; nearestDist=d; }
  }
  $("speed").textContent = current.speedKmh == null ? "—" : Math.round(current.speedKmh);
  if (!nearest || nearestDist > RADIUS_M) {
    $("limit").textContent="—"; $("distance").textContent="—";
    setState("", "NORMAL", "Sin radares registrados a menos de 300 metros");
    return;
  }
  $("limit").textContent=`${nearest.limit} km/h`;
  $("distance").textContent=fmtDist(nearestDist);
  if (current.speedKmh != null && current.speedKmh > nearest.limit) {
    setState("red","VELOCIDAD EXCEDIDA","Radar próximo: reducí la velocidad de forma segura");
  } else {
    setState("yellow","RADAR PRÓXIMO","Dentro del límite registrado");
  }
}
function startGPS() {
  if (!("geolocation" in navigator)) { $("message").textContent="Este navegador no ofrece geolocalización."; return; }
  if (!window.isSecureContext) { $("message").textContent="El GPS requiere HTTPS. Publicá esta PWA en un hosting seguro para probarla."; return; }
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId=null; $("start").textContent="Activar GPS"; $("message").textContent="GPS pausado."; return; }
  $("message").textContent="Solicitando permiso de ubicación…";
  watchId=navigator.geolocation.watchPosition(pos=>{
    const c=pos.coords;
    current={lat:c.latitude,lon:c.longitude,speedKmh:c.speed == null ? null : Math.max(0,c.speed*3.6),heading:c.heading,accuracy:c.accuracy};
    $("message").textContent=`GPS activo · precisión aproximada ${Math.round(c.accuracy)} m`;
    evaluate();
  },err=>{
    const msgs={1:"Permiso de ubicación denegado. Revisá Ajustes de Safari.",2:"No se pudo determinar la ubicación.",3:"Se agotó el tiempo para obtener GPS."};
    $("message").textContent=msgs[err.code]||err.message;
    if (watchId!==null) navigator.geolocation.clearWatch(watchId);
    watchId=null; $("start").textContent="Activar GPS";
  },{enableHighAccuracy:true,maximumAge:1000,timeout:20000});
  $("start").textContent="Pausar GPS";
}
$("start").addEventListener("click",startGPS);
$("add").addEventListener("click",()=>{
  if (!current) { $("message").textContent="Primero activá el GPS y esperá a obtener tu ubicación."; return; }
  const type=$("type").value, limit=Number($("limitInput").value), note=$("direction").value.trim();
  radars.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type,limit,note,lat:current.lat,lon:current.lon,createdAt:Date.now()});
  save(); $("direction").value=""; $("message").textContent="Radar guardado en este dispositivo."; evaluate();
});
$("clear").addEventListener("click",()=>{
  if (!radars.length) return;
  if (confirm("¿Eliminar todos los radares guardados en este teléfono?")) {radars=[];save();evaluate();}
});
renderRadars();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
