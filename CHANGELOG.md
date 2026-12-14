# Cambios

## 1.0.1 (2026-12-14)
- Si faltan archivos en el servidor, la app lo dice en pantalla en vez de quedar en blanco.
- El service worker se instala aunque falte algún archivo.
- Agregada la etiqueta `mobile-web-app-capable` (aviso de Chrome).

## 1.0.0 (2026-12-14)
- Proyecto ordenado para VS Code / Git: `src/core` (lógica), `src/web`, `src/screen`, `assets`, `data`, `tools`, `firmware`, `tests`.
- Menú de ajustes: alertas y sonido, distancias, pantalla, GPS e inicio, luz Bluetooth, radares y datos, acerca de.
- Arranque simple: bienvenida la primera vez; después el GPS arranca solo.
- Luz: un solo botón “Conectar luz” con estado visible, reconexión automática y `getDevices()` donde el navegador lo permite.
- Pitidos en el teléfono (verde, naranja, rojo continuo), botón de silencio, vibración.
- Distancias y margen configurables.
- Ícono nuevo e instalable (manifest).
- Firmware de la luz v0.3: pitido continuo en rojo.
- Sin la etiqueta BETA.

## 0.9.1
- Pantalla completa horizontal con dos ojos (opción B).
