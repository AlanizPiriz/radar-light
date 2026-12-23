# Cambios

## App nativa 2.0.6 (2026-12-23)
- Voz más fuerte en el auto: el modo "aviso de navegación" (que CarPlay pasa más bajo) se usa solo con la radio
  del auto (celular sin reproducir nada). Con Spotify / música del celular o fuera del auto: volumen normal y la
  música baja un poco mientras Ramón habla. Ajuste nuevo "Volumen de Ramón en el auto": Automático / Siempre fuerte.
- Frases otra vez un poco más fuertes (~-10 LUFS).
- Saludo: si el audio del auto todavía no está listo, reintenta cada 5 s durante 1 minuto.
- Radar que se apagaba parado en el semáforo y volvía al arrancar: parado, el iPhone no da velocidad y la deriva
  del GPS calculaba un rumbo cualquiera. Ahora sin velocidad el rumbo solo cambia después de 30 m.

## App nativa 2.0.5 (2026-12-23)
- Voz de Ramón más fuerte (Alan: "se escucha muy baja"): las 40 frases normalizadas a unos -11 LUFS, compresión
  suave y limitador (antes -15 a -20 LUFS, unos 6-8 dB más bajas que los pitidos).

## App nativa 2.0.4 + firmware 0.7.0 (2026-12-22)
- **El radar ya pasado no se vuelve a prender**: Ramón recuerda los radares que pasaste y no los vuelve a avisar
  hasta que te alejes 300 m (o des la vuelta). Antes, el GPS "saltaba" unos metros justo después del radar
  (o el mismo radar venía repetido de MTOP y OpenStreetMap) y la alerta se prendía un instante (`src/core/passed.js`).
- **La radio de CarPlay ya no se corta**: los pitidos y la voz del teléfono suenan como aviso de navegación
  (modo `voicePrompt`, como Waze) y el audio se suelta apenas terminan. Nuevo ajuste
  "Con la radio del auto, que pite la luz" por si igual se corta.
- **Voz de Ramón** (prueba, voz "Jacinto" de ElevenLabs): "Radar a 300", "Radar, máxima 60", "Vas justito",
  "¡Aflojá, m'hijo!", "¡Zafaste!", saludo al subir, "Anotado", "¿Paramos un ratito?"… Solo cuando suena el
  teléfono. Ajuste "Voz de Ramón" (Voz / Solo pitidos) y botón "Probar voz".
- **"¿Sigue ahí?"**: al pasar por un móvil / control que marcaste hace más de 3 min, Ramón pregunta.
  Botón de la luz o "Sí" = queda 4 h más; "No" o sin respuesta en 15 s = se borra (con Deshacer).
- **Accesorios de Ramón** (en la app y en la pantallita): gorro de Navidad (1/12 al 6/1), antifaz en Carnaval,
  paraguas si llueve donde estás (Open-Meteo, ubicación redondeada), mate de 6 a 10 h, lentes en verano;
  a mano: celeste de partido y gaucho. Ajuste en Pantalla → "Accesorio de Ramón".
- **Reacciones**: se duerme si estás parado más de 2 min, susto con una frenada fuerte, festeja (¡Zafaste!)
  al pasar un radar bien, y a las 2 h de manejo pone cara de cansado y sugiere parar.
- Firmware 0.7.0: dibuja accesorios y reacciones (`accesorios.h`, generado con `node tools/gen-accesorios-h.mjs`
  desde `src/screen/anims/accesorios.js`). Paquete Bluetooth de 14 bytes (bytes 11-13: accesorio, reacción,
  nonce). Compila al 58 %. Con firmware viejo la app anda igual (sin accesorios en la luz).
- **Sin distracciones**: ajuste Pantalla → "Animaciones y reacciones" (apagado = sin ojos, accesorios ni reacciones,
  en la app y en la luz; las alertas siguen igual). Para el bip de siempre: "Voz de Ramón" → Solo pitidos.
- Pendiente: la tarjeta en vivo (pantalla bloqueada / CarPlay) queda para una versión aparte.
- Web: sw.js CACHE ramon-1.5.1 (archivos nuevos en la lista).

## App nativa 2.0.3 (2026-12-20)
- **Pita uno solo**: nuevo ajuste "Dónde pitar" (Alertas y sonido): Automático / Solo la luz / Solo el teléfono.
  Automático: si el iPhone suena por los parlantes del auto (Bluetooth o CarPlay) pita el teléfono y la luz
  queda callada (sigue mostrando los colores); si no, pita la luz. Sin luz conectada pita el teléfono.
  Reemplaza a "Pitidos en el teléfono" y "Pitar también con la luz conectada".
- Módulo propio `nativa/modules/ramon-audio` (Swift) para saber por dónde sale el sonido.

## App nativa 2.0.2 + firmware 0.6.2 (2026-12-20)
- Los pitidos del teléfono suenan **encima de la música** sin bajarle el volumen (antes la bajaban y a veces
  quedaba baja).
- Firmware 0.6.2: al prender la luz en el auto ya no aparece "NO ES MI SENTIDO" solo. El botón se ignora
  hasta verlo suelto 300 ms, y los "toques" de menos de 30 ms (ruido) se descartan.

## App nativa 2.0.1 (2026-12-20)
- **GPS solo en el auto**: si ya conectaste una luz, con Ramón en segundo plano y sin la luz por 3 minutos
  se apaga el GPS (antes quedaba prendido todo el día si abrías la app a mano). Se vuelve a prender solo
  cuando la luz se conecta o cuando abrís Ramón. Se puede desactivar en Ajustes → GPS y segundo plano.

## App nativa 2.0.0 (2026-12-20) · primera versión para iPhone
- Nueva carpeta `nativa/`: app Ramón nativa con Expo (SDK 58). Misma lógica (`src/core`), mismos ajustes,
  mismo diseño y los 12 estilos de ojos (`src/screen/anims`, dibujados tal cual).
- **Sigue andando con la pantalla apagada o usando otra app**: GPS en segundo plano (barrita azul),
  luz Bluetooth y pitidos del teléfono mezclados con la música.
- **La luz se conecta sola**: la primera vez se busca con “Conectar luz”; después, al abrir la app y cada vez
  que la luz aparece (al prender el auto), sin tocar nada.
- **Arranca sola al subir al auto**: cuando la luz se prende con el auto, iOS reconecta y despierta a Ramón,
  que prende el GPS sola. Si la luz desaparece 3 minutos, apaga ese GPS. Necesita ubicación en "Siempre".
- La base de radares (Uruguay + Argentina) se baja de la web de Ramón en GitHub Pages y queda guardada para
  andar sin señal. Botón “Actualizar ahora” en Ajustes → Radares y datos.
- `.github/workflows/iphone.yml`: arma `Ramon.ipa` sin firmar en una Mac de GitHub y lo publica en Releases.
  Se instala con SideStore y un Apple ID gratis (ver `nativa/LEEME.md`).
- La app web sigue igual (1.5.0).

## 1.5.0 (2026-12-18) · Argentina
- La app carga también **data/radars-ar.json** (Argentina) junto con la de Uruguay. Por ahora carga todo junto;
  más adelante se podrá elegir el país.
- Nueva herramienta `tools/build_radars_ar.py`: radares fijos autorizados de la ANSV (rutas nacionales) +
  OpenStreetMap, con el mismo formato que la de Uruguay. Primera corrida: 1485 radares.
- Ajustes → Radares y datos muestra cuántos son de MTOP, ANSV y OpenStreetMap. Créditos de la ANSV en "Acerca de".

## 1.4.1 (2026-12-18)
- Estilo de ojos nuevo: Fumanchero (ojos caídos y medio rojos, con el faso y el humo). Son 12. En la luz, con firmware 0.6.1.

## 1.4.0 (2026-12-18) · ahora se llama Ramón
- Nuevo nombre e ícono: **Ramón** (cara con boina, ojos y bigote amarillo).
- Diseño nuevo, oscuro con amarillo de marca: tu velocidad grande dentro de un radar que gira,
  tarjeta del radar ("Radar fijo · A 650 m" + cartel del límite), botón de silencio y botón MARCAR amarillo.
- Los avisos usan los mismos colores que la luz: verde #30D158, naranja #FF9F0A, rojo #FF3B30.
  Los ojos de Ramón en la barra de arriba también cambian de color con la alerta.
- 5 estilos de ojos nuevos: Ramón (de fábrica), guiño, sorpresa, corazones y pícaros (11 en total).
  Con el firmware 0.6 la pantallita también los tiene.
- La luz con firmware 0.6 se llama "Ramon" en Bluetooth (la app la encuentra igual).

## 1.3.0 (2026-12-15)
- Nuevo modo de color (por defecto): con un radar adelante, verde si vas bien, naranja cerca del límite
  (10 km/h abajo, configurable a 5 o 15) y rojo si te pasaste del límite. Si no se sabe el límite, usa la distancia.
- El modo anterior (por distancia) sigue en Ajustes → Alertas y sonido → Color de la luz.

## 1.2.0 (2026-12-15)
- 4 estilos de ojos nuevos: curiosos, dormilón, felices y robot (Ajustes → Pantalla → Animación de espera).
- La luz con pantalla (firmware 0.5) usa el mismo estilo de ojos y el mismo intervalo que elegís en la app.
- "Ver animación" y "Simular radar" también se ven en la pantallita de la luz.

## 1.1.1 (2026-12-15)
- La pantalla del celular ya no se apaga mientras el GPS está andando: se vuelve a pedir el bloqueo de pantalla
  cuando el sistema lo suelta, y donde no existe (Bluefy, iPhone viejo) se usa un video negro mudo en bucle.

## 1.1.0 (2026-12-15)
- La app le manda a la luz la distancia al radar, el límite, tu velocidad y si es móvil (paquete de 8 bytes).
  El firmware viejo lee solo los primeros 3 bytes, así que sigue andando igual.
- Firmware nuevo `firmware/radar_light_pantalla` (v0.4) para la luz con pantalla TFT 1.8" ST7735:
  distancia, límite, velocidad, color del estado, fondo rojo que parpadea, ojos cada 20 s sin radar,
  aviso en pantalla al marcar un radar con el botón.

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
