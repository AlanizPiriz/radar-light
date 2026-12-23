// Service worker: guarda la app para que abra sin internet.
// Al cambiar cualquier archivo, subí el número de CACHE para que los teléfonos bajen la versión nueva.
const CACHE = "ramon-1.5.2";
const FILES = [
  "./", "./index.html", "./manifest.webmanifest",
  "./src/web/styles.css", "./src/web/app.js", "./src/web/menu.js", "./src/web/storage.js",
  "./src/web/gps.js", "./src/web/light-ble.js", "./src/web/sound.js",
  "./src/core/index.js", "./src/core/geo.js", "./src/core/heading.js", "./src/core/alerts.js",
  "./src/core/radars.js", "./src/core/osm-limit.js", "./src/core/light-protocol.js", "./src/core/settings.js", "./src/core/passed.js", "./src/core/accesorio.js",
  "./src/screen/screen.js", "./src/screen/anims/index.js", "./src/screen/anims/ojos.js", "./src/screen/anims/ojo.js",
  "./src/screen/anims/comun.js", "./src/screen/anims/curiosos.js", "./src/screen/anims/dormilon.js", "./src/screen/anims/felices.js", "./src/screen/anims/robot.js",
  "./src/screen/anims/ramon-forma.js", "./src/screen/anims/ramon.js", "./src/screen/anims/accesorios.js", "./src/screen/anims/guino.js", "./src/screen/anims/sorpresa.js", "./src/screen/anims/corazones.js", "./src/screen/anims/picaros.js", "./src/screen/anims/fumanchero.js",
  "./assets/icons/icon-192.png", "./assets/icons/icon-512.png", "./assets/icons/icon-maskable-512.png", "./assets/icons/apple-touch-icon.png", "./data/radars-ejemplo.json",
];
const isData = (url) => url.pathname.endsWith(".json") && !url.pathname.endsWith("manifest.webmanifest");

self.addEventListener("install", (e) => e.waitUntil(
  // Archivo por archivo: si uno falta (404), los demás igual se guardan y la app se instala
  caches.open(CACHE).then((c) => Promise.all(FILES.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()),
));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()),
));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Overpass (límites OSM) va directo a internet
  // Los datos de radares: primero internet (para tener la última versión), si no hay, lo guardado
  if (isData(url)) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
