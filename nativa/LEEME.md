# Ramón · app nativa (iPhone primero, Android después)

App de Ramón hecha con Expo / React Native. Hace lo mismo que la web, pero **sigue andando con la pantalla
apagada o usando otra app** (Waze, Spotify…): GPS en segundo plano, luz Bluetooth y pitidos.

No necesitás Mac ni pagar Apple: la app se arma en una Mac de GitHub (gratis en repos públicos) y la
instalás con **SideStore** usando tu Apple ID común.

---

## 1. Subir los archivos (una vez, y cada vez que te mande una versión nueva)

Del zip copiá a la carpeta del repo `radar-light`:

- la carpeta **`nativa/`** entera
- **`.github/workflows/iphone.yml`** (la carpeta `.github` empieza con punto: en Windows a veces no se ve,
  activá "Elementos ocultos" en el Explorador)
- `README.md` y `CHANGELOG.md` (actualizados)

Después, como siempre:

```
git add -A
git commit -m "App nativa 2.0.0"
git push
```

## 2. GitHub arma la app (≈ 20 minutos)

1. En github.com/AlanizPiriz/radar-light → pestaña **Actions** → **App iPhone**. Arranca sola con el push.
   (Si nunca usaste Actions, GitHub puede pedirte que lo habilites con un botón verde.)
2. Cuando termina con ✓ verde, en la página del repo → **Releases** → **"iPhone · última versión"**
   está el archivo **Ramon.ipa**.
3. Para armarla de nuevo sin cambiar nada: Actions → App iPhone → **Run workflow**.

Si sale ✗ rojo, mandame una captura del paso que falló (o el texto del final).

## 3. Instalar SideStore en el iPhone (una sola vez, con la PC)

1. En la PC: instalá **iTunes** (de Microsoft Store o apple.com) y **iloader** (github.com/nab138/iloader → Releases).
2. En el iPhone: instalá **LocalDevVPN** desde el App Store.
3. Conectá el iPhone a la PC con el cable, abrí iloader, entrá con tu Apple ID, elegí tu iPhone y
   **SideStore (Stable)**.
4. En el iPhone:
   - Ajustes → General → **VPN y gestión de dispositivos** → tocá tu Apple ID → **Confiar**.
   - Ajustes → Privacidad y seguridad → **Modo de desarrollador** → activalo (se reinicia).
5. Abrí LocalDevVPN → **Connect**. Abrí SideStore → Mis apps → tocá "7 DAYS" al lado de SideStore y
   entrá con el mismo Apple ID.

Desde acá ya no hace falta la PC.

## 4. Instalar Ramón

1. En el iPhone, abrí en Safari la página de Releases del repo y descargá **Ramon.ipa** (queda en Archivos → Descargas).
2. Prendé **LocalDevVPN** (Connect).
3. SideStore → Mis apps → **+** (arriba a la izquierda) → elegí Ramon.ipa.
4. Abrí Ramón → Empezar → permití la ubicación (**Al usar la app**, y cuando te pregunte después,
   **Cambiar a "Siempre"**) y el Bluetooth.

**Importante:** instalala directo en SideStore, no dentro de LiveContainer (adentro de LiveContainer el
segundo plano no anda).

### Cada 7 días
Las apps firmadas con Apple ID gratis vencen a los 7 días. Antes de que venza: LocalDevVPN → Connect, y en
SideStore → Mis apps → **Refresh All**. Para una versión nueva de Ramón, descargá el Ramon.ipa nuevo e
instalalo igual que arriba (se reemplaza y no pierde tus radares ni ajustes).

Límites del Apple ID gratis: 3 apps a la vez (SideStore cuenta como una) y 10 apps nuevas por semana.

---

## Novedades de la 2.0.4
- La alerta ya no se vuelve a prender un instante después de pasar el radar.
- Pitidos y voz como aviso de navegación: con CarPlay y la radio puesta, suena encima y la radio vuelve.
  Si igual se corta: Ajustes → Alertas y sonido → "Con la radio del auto, que pite la luz".
- Voz de Ramón (Jacinto). Se cambia en Ajustes → Alertas y sonido → "Voz de Ramón".
- "¿Sigue ahí?" para tus móviles / controles marcados.
- Accesorios y reacciones de Ramón (Ajustes → Pantalla → "Accesorio de Ramón"). Para verlos en la luz,
  cargá el firmware 0.7.0 (carpeta firmware/radar_light_pantalla, con el archivo nuevo accesorios.h).

## Qué tiene la 2.0.0

- Todo lo de la web 1.5.0: radar con tu velocidad, tarjeta del radar, MARCAR (1 toque fijo, 2 toques móvil),
  "No es mi sentido", límites, todos los ajustes, pantalla completa horizontal con los 12 estilos de ojos,
  "Simular radar".
- **Pantalla apagada**: el GPS sigue (barrita azul arriba), la luz sigue recibiendo el estado y los
  pitidos del teléfono suenan mezclados con la música.
- **Luz que se conecta sola**: la primera vez tocá "Conectar luz" (la busca por Bluetooth). Después se
  conecta sola al abrir Ramón, y si apagás el auto queda esperando: cuando la luz vuelve a prender, se conecta
  sin tocar nada, aunque el teléfono esté en el bolsillo.
- Base de radares: se baja de alanizpiriz.github.io/radar-light/data/ (Uruguay + Argentina) una vez por día
  y queda guardada para andar sin señal. Si nunca se pudo bajar, usa la lista de ejemplo (MTOP).
- Tus radares y ajustes quedan en el teléfono (los de la web no pasan solos a la app: son lugares distintos).

## Arranca sola al subir al auto

Con la luz enchufada al USB del auto no hace falta abrir Ramón:

1. Prendés el auto → la luz se prende → el iPhone la reconecta solo (aunque esté bloqueado en el bolsillo).
2. Si Ramón estaba dormida, iOS la despierta por la luz y Ramón **prende el GPS sola**.
3. Bajás del auto → con Ramón en segundo plano y sin la luz por 3 minutos, Ramón apaga el GPS para no gastar
   batería (desaparece la flecha de ubicación). Con la app abierta en pantalla, el GPS sigue.
   Se puede desactivar en Ajustes → GPS y segundo plano → "GPS solo en el auto".

Para que ande:
- Ubicación en **"Siempre"** (Ajustes → Ramón → Ubicación). Con "Al usar la app", iOS no deja prender el GPS
  si la app no está abierta.
- Ajustes de Ramón → GPS y segundo plano → "Arrancar el GPS al abrir la app" prendido (viene así).
- **No cierres Ramón deslizándola hacia arriba** en el selector de apps: si la cerrás a mano, iOS no la
  vuelve a despertar hasta que la abras vos. Si iOS la cierra sola (por memoria), sí la despierta.

**Respaldo sin luz** (o si alguna vez no arranca): app Atajos → Automatización → Nueva → **Bluetooth** →
elegí el Bluetooth del auto → "Se conecta" → Ejecutar inmediatamente → acción **Abrir app → Ramón**.
Así, al conectarse el teléfono al auto, Ramón se abre sola.

## Para probar en el auto

1. Abrí Ramón, conectá la luz, bloqueá el teléfono y salí a manejar: la luz tiene que seguir cambiando de
   color y, sin luz, el teléfono tiene que pitar.
2. Apagá y prendé el auto: la luz tiene que volver a conectarse sola.
3. Con Ramón en segundo plano (sin cerrarla), dejá el auto apagado más de 3 minutos, volvé y prendelo sin tocar el teléfono: la luz tiene que conectarse y empezar a avisar.
4. Si algo de eso no anda, contame qué pasó y en qué momento.

---

## Para programar (opcional)

```
cd nativa
npm install
npm run anims        # si cambiaste algún archivo de src/screen/anims
npm run bundle-ios   # comprueba que todo el JavaScript arma bien (no necesita Mac)
```

- `src/engine.js`: el motor (GPS → alertas → luz y pitidos). No depende de la pantalla.
- `src/location.js`: GPS en segundo plano (expo-location + expo-task-manager).
- `src/light.js`: luz Bluetooth (react-native-ble-manager), conexión automática.
- `modules/ramon-audio/`: módulo propio en Swift que dice por dónde sale el sonido (auto o teléfono).
- `src/sound.js`: pitidos (expo-audio, `assets/sonidos/*.wav`, mismos tonos que la web).
- `src/data.js`: baja y guarda la base de radares.
- `src/ui/`: pantallas (Main = vertical, Pantalla = horizontal, Menu = ajustes, Eyes = animaciones de ojos).
- La lógica viene de `../src/core` y las animaciones de `../src/screen/anims` (metro.config.js las incluye).
- `app.json`: nombre, ícono, permisos y modos de segundo plano (location, bluetooth-central, audio).
- El nombre interno del paquete es `uy.ramon.app`; SideStore le agrega tu código de equipo al instalar.
