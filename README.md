# Ramón (antes Radar Light)

Alertas de radares de velocidad con luz de tablero. Versión **1.4.1** (app web / PWA).

- **Verde**: radar adelante a menos de 500 m · **Naranja**: a menos de 150 m · **Rojo**: vas al límite menos 5 km/h o más rápido (pitido continuo).
- Filtro de sentido: solo avisa los radares de tu mano y tu calle.
- Botón **MARCAR**: 1 toque = radar fijo, 2 toques = móvil / control (vence en 4 h).
- **Pantalla completa** al girar el teléfono: negra, se enciende cerca de un radar; cada tanto pasan los dos ojos.
- **Luz Bluetooth** (ESP32-C3) opcional, con reconexión automática.
- Menú de ajustes: alertas y sonido, distancias, pantalla, GPS, luz, radares y datos, acerca de.

## Abrir en VS Code

1. Descomprimí el zip y abrí la carpeta **`radar-light`** en VS Code (Archivo → Abrir carpeta).
2. Para probarla en la computadora:
   - Con la extensión **Live Server** (VS Code la sugiere): clic derecho en `index.html` → *Open with Live Server*.
   - O con Node instalado: `npm run dev` y abrí http://localhost:8080
3. Pruebas de la lógica: `npm test`.

> El GPS y el Bluetooth solo funcionan en `https://` o en `localhost`. En el teléfono, usá la versión publicada (GitHub Pages).

## Publicar en GitHub Pages

1. Creá un repositorio (por ejemplo `radar-light`) y subí **el contenido** de esta carpeta (no el zip).
   Con Git: `git init`, `git add .`, `git commit -m "Radar Light 1.0"`, y `git push` al repo.
2. En GitHub: *Settings → Pages → Branch: main / (root)*.
3. Copiá tu base de radares a **`data/radars-uy.json`** (ver abajo).

Cada vez que cambies archivos, subí el número de `CACHE` en `sw.js` para que el teléfono baje la versión nueva.

## Datos de radares

La app busca la base en este orden:

1. `data/radars-uy.json` → **tu base completa** (MTOP + OpenStreetMap)
2. `radars-uy.json` en la raíz → donde la tenías hasta la 0.9
3. `data/radars-ejemplo.json` → ejemplo incluido (solo los 122 radares del MTOP)

Para generar o actualizar tu base, en la carpeta del proyecto:

```
py tools/build_radars.py
```

Guarda el resultado en `data/radars-uy.json`. `py tools/mapa_radares.py` arma un mapa para revisarla.
El zip **no** trae `radars-uy.json`, así no pisa el tuyo.

**Argentina:** `py tools/build_radars_ar.py` baja los radares fijos autorizados de la ANSV (rutas nacionales)
+ OpenStreetMap y guarda `data/radars-ar.json`. La app carga Uruguay y Argentina juntos.

## Estructura

```
radar-light/
├─ index.html              pantalla principal (y menús)
├─ manifest.webmanifest    datos de la app instalable
├─ sw.js                   funciona sin internet (caché)
├─ src/
│  ├─ core/                LÓGICA PURA, sin navegador: se reutiliza en Android/iPhone
│  │  ├─ geo.js            distancias y rumbos
│  │  ├─ heading.js        rumbo confiable (no cambia al frenar)
│  │  ├─ alerts.js         verde / naranja / rojo + filtro de sentido
│  │  ├─ radars.js         combinar base + mis radares, marcar, vencimientos
│  │  ├─ osm-limit.js      límite de velocidad desde OpenStreetMap
│  │  ├─ light-protocol.js protocolo Bluetooth con la luz
│  │  └─ settings.js       ajustes y valores por defecto
│  ├─ web/                 lo propio del navegador
│  │  ├─ app.js            conecta todo (pantalla, GPS, luz, menú)
│  │  ├─ menu.js           menú de ajustes
│  │  ├─ gps.js · light-ble.js · sound.js · storage.js
│  │  └─ styles.css
│  └─ screen/              pantalla completa horizontal + animaciones (ojos)
├─ assets/icons/           íconos de la app
├─ data/                   bases de radares (radars-ejemplo.json; poné acá radars-uy.json y radars-ar.json)
├─ tools/                  scripts Python (build_radars.py, mapa, conteo)
├─ firmware/radar_light_ble/  código de la luz (Arduino, ESP32-C3)
├─ firmware/radar_light_pantalla/  código de la luz con pantalla TFT
├─ nativa/                APP NATIVA (Expo): ver nativa/LEEME.md
├─ .github/workflows/      iphone.yml: arma Ramon.ipa en una Mac de GitHub
├─ tests/                  pruebas de la lógica (npm test)
└─ docs/capturas/          capturas de pantalla
```

## Conexión automática: qué se puede en web y qué no

| | Web (esta versión) | App nativa (próximo paso) |
|---|---|---|
| GPS al abrir | Arranca solo (el permiso se pide una vez) | Igual |
| GPS con pantalla bloqueada | No | Sí |
| Luz: reconectar si se corta | Sí, sola | Sí |
| Luz: conectar al abrir la app | Un toque en “Conectar luz” (Chrome lo exige). Solo sin toque si Chrome tiene activada la función experimental *getDevices* | Sola |
| Luz en iPhone | Solo abriendo la app con **Bluefy** (Safari no tiene Bluetooth) | Sola |
| Sonido en iPhone | Después del primer toque en la pantalla | Siempre |

## Luz Bluetooth (firmware)

`firmware/radar_light_ble/radar_light_ble.ino` **v0.3**: igual que la 0.2 (4 LEDs + parlantito, placa PRO v2) y además
**pitido continuo mientras está en rojo** (1 por segundo). Se apaga desde *Ajustes → Alertas y sonido → Pitido continuo en rojo*,
y el botón de la campana silencia también la luz. Con la protoboard de 1 LED, cambiá `CANT_LEDS = 4` por `1`.

Cargarlo: Arduino IDE → placa *ESP32C3 Dev Module* → librería *Adafruit NeoPixel* → Subir.

**Luz con pantalla:** `firmware/radar_light_pantalla/` **v0.5** (TFT 1.8" ST7735 128x160). Cables y librerías en su `LEEME.txt`.
Muestra distancia, límite, velocidad, color del estado y la cara de Ramón / los ojos cuando no hay radar. 12 estilos de ojos (los elegís en la app; firmware 0.6 + app 1.4). Necesita `ramon_forma.h` en la misma carpeta.

Protocolo (app → luz, 8 bytes): `[estado 0-3, brillo 0-255, flags, distancia lo, distancia hi, límite, velocidad, info]`.
flags bit0 = silencio, bit1 = pitido continuo en rojo. Distancia en metros (65535 = sin radar), límite 0 = sin dato,
velocidad 255 = sin dato, info bit0 = móvil, bit1 = sentido desconocido, bit2 = GPS ok. El firmware sin pantalla lee solo los 3 primeros.
Luz → app: 1 = radar fijo, 2 = móvil, 3 = “no es mi sentido”.

## App nativa (iPhone, después Android)

Está en la carpeta **`nativa/`** (Expo / React Native). Usa la misma lógica de `src/core/` y las mismas
animaciones de `src/screen/anims/` (no hay copias: si cambiás algo ahí, cambia en la web y en la app).
Anda con la pantalla apagada: GPS en segundo plano, luz Bluetooth que se conecta sola y pitidos.
Cada push que toque `nativa/`, `src/core/` o `src/screen/anims/` arma el `.ipa` en GitHub Actions y lo deja
en **Releases → “iPhone · última versión”**. Cómo instalarlo en el iPhone: [`nativa/LEEME.md`](nativa/LEEME.md).

---
Avisos preventivos. El GPS, el sentido y los datos pueden tener errores. Respetá siempre la señalización.
Datos: MTOP · © colaboradores de OpenStreetMap (ODbL).
