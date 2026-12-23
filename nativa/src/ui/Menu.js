// Menú de ajustes (mismas páginas y opciones que la web).
import { useState } from "react";
import { Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDistance } from "../../../src/core/geo.js";
import { MOBILE_TTL } from "../../../src/core/radars.js";
import { ANIMS } from "../../../src/screen/anims/index.js";
import * as En from "../engine.js";
import { C } from "./theme.js";
import { Back, Bt, Chevron, Close } from "./icons.js";
import { useEngine } from "./hooks.js";
import { DATA_SITE } from "../data.js";
import { ACCESORIO_NOMBRE } from "../../../src/core/accesorio.js";
import { liveAvailable } from "../live.js";

export const VERSION = "2.0.6";
const E = En.E, SPEEDS = [30, 45, 60, 75, 90, 105, 110, 120];
const yes = (q, fn) => Alert.alert("Ramón", q, [{ text: "Cancelar", style: "cancel" }, { text: "Sí", style: "destructive", onPress: fn }]);

const PAGES = [
  { id: "alerts", group: "Manejo", icon: "🔔", title: "Alertas y sonido",
    summary: (S) => (S.alertMode === "speed" ? `Color por velocidad · naranja a ${S.yellowMargin} km/h` : `Color por distancia · rojo a ${S.margin} km/h`) + (S.mute ? " · silenciado" : ""),
    items: [
      { type: "toggle", key: "mute", label: "Silenciar todo", hint: "Apaga los pitidos del teléfono y de la luz. También con la campana." },
      { type: "choice", key: "soundWhere", label: "Dónde pitar", options: [["auto", "Automático"], ["light", "Solo la luz"], ["phone", "Solo el teléfono"]], hint: "Siempre pita uno solo. Automático: si el teléfono suena por los parlantes del auto (Bluetooth o CarPlay), pita el teléfono y la luz no; si no, pita la luz. Sin luz conectada, pita el teléfono (encima de la música, también con la pantalla apagada)." },
      { type: "status", text: () => E.inCar ? "🔊 Ahora el teléfono suena por el auto" : "📱 Ahora el teléfono suena por su parlante" },
      { type: "choice", key: "voice", label: "Voz de Ramón", options: [["jacinto", "Voz (Jacinto)"], ["off", "Solo pitidos"]], hint: "Cuando suena el teléfono, Ramón habla: “Radar a 300”, “Aflojá, m'hijo”, “¡Zafaste!”… La luz sigue con sus pitidos. Voz de prueba hecha con ElevenLabs." },
      { type: "choice", key: "voiceVolume", label: "Volumen de Ramón en el auto", options: [["auto", "Automático"], ["loud", "Siempre fuerte"]], hint: "Automático: con la radio del auto, Ramón suena como aviso de navegación (se mezcla con la radio y después vuelve, pero CarPlay lo pasa más bajo); con música del celular suena a volumen normal. Siempre fuerte: volumen normal siempre (con la radio FM puede que el auto cambie a Bluetooth y no vuelva)." },
      { type: "toggle", key: "radioToLight", label: "Con la radio del auto, que pite la luz", hint: "Si el teléfono está conectado al auto pero no suena nada desde el celular (por ejemplo, escuchás la radio FM), pita la luz y el teléfono queda callado. Apagado: el teléfono avisa como aviso de navegación (en CarPlay se mezcla con la radio y después vuelve)." },
      { type: "toggle", key: "redContinuous", label: "Pitido continuo en rojo", hint: "Mientras vayas por encima del límite sigue pitando." },
      { type: "toggle", key: "vibrate", label: "Vibrar" },
      { type: "choice", key: "alertMode", label: "Color de la luz", options: [["speed", "Según mi velocidad"], ["distance", "Según la distancia"]], hint: "Velocidad: con un radar adelante, verde si vas bien, naranja cerca del límite, rojo si te pasaste. Distancia: verde al acercarte, naranja cerca del radar, rojo cerca del límite." },
      { type: "choice", key: "yellowMargin", label: "Naranja desde (modo velocidad)", options: [[5, "5 km/h abajo"], [10, "10 km/h abajo"], [15, "15 km/h abajo"]], hint: "Ej. con 10 y un límite de 60: verde hasta 49, naranja de 50 a 60, rojo desde 61." },
      { type: "choice", key: "margin", label: "Rojo desde (modo distancia)", options: [[0, "0"], [3, "3 km/h"], [5, "5 km/h"], [10, "10 km/h"]] },
      { type: "buttons", buttons: [["Probar sonido", () => En.testSound()], ["Probar voz", () => En.testVoice()]] },
    ] },
  { id: "distances", group: "Manejo", icon: "📏", title: "Distancias",
    summary: (S) => `Verde a ${formatDistance(S.greenRange)} · naranja a ${S.orangeRange} m`,
    items: [
      { type: "choice", key: "greenRange", label: "Primer aviso (verde)", options: [[300, "300 m"], [500, "500 m"], [800, "800 m"], [1000, "1 km"]], hint: "En ruta conviene más distancia; en ciudad, menos." },
      { type: "choice", key: "orangeRange", label: "Radar cerca (naranja)", options: [[100, "100 m"], [150, "150 m"], [200, "200 m"], [300, "300 m"]] },
    ] },
  { id: "screen", group: "Manejo", icon: "📱", title: "Pantalla",
    summary: (S) => (S.screen ? `Pantalla completa al girar · ${ANIMS[S.anim]?.nombre || ""}` : "Pantalla completa apagada"),
    items: [
      { type: "toggle", key: "screen", label: "Pantalla completa al girar el teléfono", hint: "En horizontal la pantalla queda negra y solo se enciende cerca de un radar." },
      { type: "toggle", key: "animations", label: "Animaciones y reacciones", hint: "Apagado = sin distracciones: la pantalla completa y la pantallita de la luz quedan negras sin radar (sin ojos que pasan, sin accesorios ni reacciones). Las alertas siguen igual." },
      { type: "list", key: "anim", label: "Animación de espera (también en la luz con pantalla)", options: () => Object.values(ANIMS).map((a) => [a.key, a.nombre]) },
      { type: "list", key: "accesorio", label: "Accesorio de Ramón (en la app y en la luz)", options: () => Object.entries(ACCESORIO_NOMBRE), hint: "Automático: gorro en Navidad, antifaz en Carnaval, paraguas si llueve donde estás, mate a la mañana y lentes en verano. Se ve con el estilo “Ramón”. Además Ramón reacciona solo: se duerme si estás parado un rato, se asusta con una frenada fuerte, festeja cuando pasás un radar bien y a las 2 horas de manejo te pide parar." },
      { type: "choice", key: "every", label: "Cada cuánto pasa la animación", options: [[10, "10 s"], [20, "20 s"], [30, "30 s"], [60, "1 min"], [120, "2 min"]] },
      { type: "toggle", key: "nightDim", label: "Atenuar de noche", hint: "De 20 a 7 h baja el brillo de la app y de la luz." },
      { type: "buttons", buttons: [["👁 Ver ojos en la luz", () => En.showEyesOnLight()], ["▶ Simular radar", (close) => { close(); En.startDemo(); }]] },
      { type: "note", text: "“Simular radar” muestra la pantalla completa: girá el teléfono para verla. La luz también la muestra." },
    ] },
  { id: "gps", group: "Conexiones", icon: "📍", title: "GPS y segundo plano",
    summary: () => ({ on: "GPS activo", wait: "Buscando señal", denied: "Sin permiso de ubicación", off: "GPS en pausa" })[E.gps] + (E.S.autoStartGps ? " · arranca solo" : ""),
    items: [{ type: "gps" }, { type: "toggle", key: "autoStartGps", label: "Arrancar el GPS al abrir la app y al conectarse la luz" },
      ...(liveAvailable() ? [{ type: "toggle", key: "liveCard", label: "Tarjeta en la pantalla bloqueada", hint: "Muestra el radar, la distancia y tu velocidad en la pantalla bloqueada y en la isla de arriba. iOS solo deja empezarla con Ramón abierto: aparece al abrir la app con el GPS andando y se cierra al pausar el GPS." }] : []),
      { type: "toggle", key: "gpsOnlyInCar", label: "GPS solo en el auto (con la luz)", hint: "Con Ramón en segundo plano, si la luz no está conectada por 3 minutos se apaga el GPS para no gastar batería. Se prende solo cuando la luz se conecta. Con la app abierta en pantalla sigue andando." }] },
  { id: "light", group: "Conexiones", icon: "💡", title: "Luz Bluetooth",
    summary: () => ({ on: "Conectada", connecting: "Conectando…", searching: "Buscando…", lost: "Esperando que aparezca", "bt-off": "Bluetooth apagado" })[En.light.status] || (En.light.known ? "Desconectada" : "Sin configurar"),
    items: [
      { type: "light" },
      { type: "toggle", key: "lightAuto", label: "Conectar sola", hint: "Al abrir la app y cada vez que la luz aparece (al prender el auto), también con la pantalla apagada." },
      { type: "choice", key: "lightBrightness", label: "Brillo de la luz", options: [["auto", "Auto"], ["low", "Bajo"], ["mid", "Medio"], ["high", "Alto"]], hint: "Auto: más bajo de noche." },
    ] },
  { id: "radars", group: "Datos", icon: "🗂️", title: "Radares y datos",
    summary: () => `${E.base.length} en la base · ${E.radars.length} marcados por vos`,
    items: [{ type: "radars" }] },
  { id: "about", group: "Ramón", icon: "ℹ️", title: "Acerca de", summary: () => `Versión ${VERSION}`, items: [{ type: "about" }] },
];

export default function Menu({ page, onClose, onPage }) {
  useEngine();
  const ins = useSafeAreaInsets();
  const p = PAGES.find((x) => x.id === page);
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]}>
      <View style={[st.sheet, { paddingTop: ins.top }]}>
        <View style={st.head}>
          <Pressable style={st.hbtn} onPress={() => (p ? onPage(null) : onClose())} hitSlop={10}>{p ? <Back /> : <View />}</Pressable>
          <Text style={st.htitle}>{p ? p.title : "Ajustes"}</Text>
          <Pressable style={st.hbtn} onPress={onClose} hitSlop={10}><Close /></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ins.bottom + 30 }} keyboardShouldPersistTaps="handled">
          {p ? p.items.map((it, i) => <Item key={i} it={it} close={onClose} />) : <Index onPage={onPage} />}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Index({ onPage }) {
  const groups = [...new Set(PAGES.map((p) => p.group))];
  return groups.map((g) => (
    <View key={g} style={{ marginBottom: 18 }}>
      <Text style={st.group}>{g}</Text>
      <View style={st.card}>
        {PAGES.filter((p) => p.group === g).map((p, i) => (
          <Pressable key={p.id} onPress={() => onPage(p.id)} style={[st.row, i > 0 && st.sep]}>
            <Text style={st.icon}>{p.icon}</Text>
            <View style={{ flex: 1 }}><Text style={st.label}>{p.title}</Text><Text style={st.hint} numberOfLines={1}>{p.summary(E.S)}</Text></View>
            <Chevron />
          </Pressable>
        ))}
      </View>
    </View>
  ));
}

function Item({ it, close }) {
  const S = E.S;
  if (it.type === "toggle") return (
    <View style={[st.card, st.row]}>
      <View style={{ flex: 1 }}><Text style={st.label}>{it.label}</Text>{!!it.hint && <Text style={st.hint}>{it.hint}</Text>}</View>
      <Switch value={!!S[it.key]} onValueChange={(v) => En.setSetting(it.key, v)} trackColor={{ true: C.y }} />
    </View>
  );
  if (it.type === "choice" || it.type === "list") {
    const opts = typeof it.options === "function" ? it.options() : it.options;
    return (
      <View style={[st.card, { padding: 14 }]}>
        <Text style={st.label}>{it.label}</Text>
        <View style={[st.chips, it.type === "list" && { flexDirection: "column" }]}>
          {opts.map(([v, t]) => (
            <Pressable key={String(v)} onPress={() => En.setSetting(it.key, v)} style={[st.chip, S[it.key] === v && st.chipOn]}>
              <Text style={[st.chipTxt, S[it.key] === v && { color: "#111" }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
        {!!it.hint && <Text style={[st.hint, { marginTop: 8 }]}>{it.hint}</Text>}
      </View>
    );
  }
  if (it.type === "buttons") return (
    <View style={st.btnRow}>{it.buttons.map(([t, fn]) => <Btn key={t} t={t} onPress={() => fn(close)} />)}</View>
  );
  if (it.type === "status") return <Text style={[st.hint, { marginBottom: 12, paddingHorizontal: 4 }]}>{it.text()}</Text>;
  if (it.type === "note") return <Text style={[st.hint, { marginBottom: 12, paddingHorizontal: 4 }]}>{it.text}</Text>;
  if (it.type === "gps") return <GpsPanel />;
  if (it.type === "light") return <LightPanel />;
  if (it.type === "radars") return <RadarsPanel />;
  if (it.type === "about") return <About />;
  return null;
}

const Btn = ({ t, onPress, kind }) => (
  <Pressable onPress={onPress} style={[st.btn, kind === "primary" && { backgroundColor: C.y }, kind === "danger" && { borderColor: "rgba(255,59,48,0.5)" }]}>
    <Text style={[st.btnTxt, kind === "primary" && { color: "#111" }, kind === "danger" && { color: C.r }]}>{t}</Text>
  </Pressable>
);

function GpsPanel() {
  const t = ({ on: `GPS activo · precisión ±${Math.round(E.gpsAcc || 0)} m`, wait: "Buscando señal de GPS…", denied: "Sin permiso de ubicación", off: "GPS en pausa" })[E.gps];
  return (
    <View style={[st.card, { padding: 14 }]}>
      <Text style={st.label}>{t}</Text>
      <Text style={st.hint}>{E.gps === "denied" ? "Habilitá la ubicación en Ajustes → Ramón → Ubicación." : "Sigue andando con la pantalla apagada o usando otra app: vas a ver la barrita azul arriba. Para cortarlo, pausá el GPS acá."}</Text>
      <View style={[st.btnRow, { marginTop: 10 }]}>
        {E.gps === "on" || E.gps === "wait" ? <Btn t="Pausar GPS" onPress={En.pauseGps} /> : <Btn t="Activar GPS" kind="primary" onPress={En.startGps} />}
        <Btn t="Ajustes del iPhone" onPress={() => Linking.openSettings()} />
      </View>
      <Text style={[st.hint, { marginTop: 10 }]}>En Ajustes → Ramón → Ubicación conviene “Siempre” y “Ubicación exacta” activada. Con “Al usar la app” también sigue en segundo plano mientras no cierres Ramón, pero no puede arrancar sola al prenderse la luz del auto: para eso hace falta “Siempre”.</Text>
    </View>
  );
}

function LightPanel() {
  const L = En.light, st0 = L.status, on = st0 === "on";
  const txt = ({ on: "Luz conectada", connecting: "Conectando…", searching: "Buscando la luz…", lost: "Esperando que aparezca la luz", "bt-off": "Bluetooth apagado" })[st0] || "Luz desconectada";
  return (
    <View style={[st.card, { padding: 14 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[st.bt, on && { backgroundColor: C.bt }]}><Bt size={22} color={on ? "#fff" : C.muted} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.label}>{txt}</Text>
          <Text style={st.hint}>{on ? "Recibe el estado cada 3 segundos." : L.known ? `Conocida: ${L.name || "Ramón"}. Se conecta sola cuando aparece.` : "Enchufá la luz: parpadea en azul cuando está lista."}</Text>
        </View>
      </View>
      <View style={[st.btnRow, { marginTop: 12 }]}>
        {on || st0 === "lost" || st0 === "connecting" ? <Btn t="Desconectar" onPress={() => L.disconnect()} /> : <Btn t={L.known ? "Conectar" : "Buscar luz"} kind="primary" onPress={() => L.connect()} />}
        {L.known && <Btn t="Olvidar luz" onPress={() => yes("¿Olvidar esta luz? Para usarla de nuevo la vas a tener que buscar.", async () => { await L.forget(); En.setSetting("lightKnown", false); })} />}
      </View>
    </View>
  );
}

function RadarsPanel() {
  const [type, setType] = useState("fixed"), [limit, setLimit] = useState(60), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const nS = (s) => E.base.filter((x) => x.src === s).length, nM = nS("mtop"), nA = nS("ansv");
  const b = E.baseInfo, at = b.at ? new Date(b.at).toLocaleDateString() : null;
  return (
    <View>
      <View style={[st.card, { padding: 14 }]}>
        <Text style={st.label}>{E.base.length} radares fijos en la base</Text>
        <Text style={st.hint}>{nM ? `MTOP ${nM} · ` : ""}{nA ? `ANSV ${nA} · ` : ""}OpenStreetMap {E.base.length - nM - nA}{b.version ? " · " + b.version : ""}</Text>
        <Text style={st.hint}>{at ? `Bajada el ${at} de ${DATA_SITE.replace("https://", "")}` : "Lista de ejemplo incluida en la app (todavía no se bajó la completa)."}</Text>
        <Text style={st.hint}>Límites fijados por vos: {Object.keys(E.limits).length} · sentidos aprendidos: {Object.keys(E.wrong).length}</Text>
        <View style={[st.btnRow, { marginTop: 10 }]}><Btn t={busy ? "Bajando…" : "Actualizar ahora"} onPress={async () => { setBusy(true); await En.updateBase(true); setBusy(false); }} /></View>
      </View>
      <Text style={st.group}>Mis radares</Text>
      {!E.radars.length && <Text style={[st.hint, { marginBottom: 12 }]}>Todavía no marcaste radares. Usá el botón MARCAR mientras manejás.</Text>}
      {[...E.radars].reverse().map((r) => (
        <View key={r.id} style={[st.card, { padding: 12 }]}>
          <Text style={st.label}>{r.type === "fixed" ? "📷 Radar fijo" : "🚓 Móvil / control"}</Text>
          <Text style={st.hint}>{new Date(r.createdAt).toLocaleString([], { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{r.note ? " · " + r.note : ""}{r.type === "mobile" ? " · vence " + new Date(r.createdAt + MOBILE_TTL).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</Text>
          <View style={[st.chips, { marginTop: 8 }]}>
            {SPEEDS.map((v) => <Pressable key={v} onPress={() => En.setRadarLimit(r.id, v)} style={[st.chipSm, r.limit === v && st.chipOn]}><Text style={[st.chipTxt, r.limit === v && { color: "#111" }]}>{v}</Text></Pressable>)}
            <Pressable onPress={() => En.deleteRadar(r.id)} style={[st.chipSm, { borderColor: "rgba(255,59,48,0.5)" }]}><Text style={[st.chipTxt, { color: C.r }]}>Eliminar</Text></Pressable>
          </View>
        </View>
      ))}
      <Text style={st.group}>Cargar uno a mano (con el auto detenido)</Text>
      <View style={[st.card, { padding: 14 }]}>
        <View style={st.chips}>{[["fixed", "Radar fijo"], ["mobile", "Móvil / control (4 h)"]].map(([v, t]) => <Pressable key={v} onPress={() => setType(v)} style={[st.chip, type === v && st.chipOn]}><Text style={[st.chipTxt, type === v && { color: "#111" }]}>{t}</Text></Pressable>)}</View>
        <View style={[st.chips, { marginTop: 8 }]}>{SPEEDS.map((v) => <Pressable key={v} onPress={() => setLimit(v)} style={[st.chipSm, limit === v && st.chipOn]}><Text style={[st.chipTxt, limit === v && { color: "#111" }]}>{v}</Text></Pressable>)}</View>
        <TextInput value={note} onChangeText={setNote} maxLength={60} placeholder="Referencia (opcional). Ej. hacia el Centro" placeholderTextColor="#666" style={st.input} />
        <Btn t="Guardar radar aquí" onPress={() => { if (En.addManual({ type, limit, note })) setNote(""); }} />
      </View>
      <Text style={st.group}>Restablecer</Text>
      <View style={st.btnRow}>
        <Btn t="Olvidar sentidos" onPress={() => yes("¿Volver a avisar todos los radares que marcaste como “no es mi sentido”?", En.resetWrong)} />
        <Btn t="Olvidar límites" onPress={() => yes("¿Olvidar los límites que fijaste a radares de la base?", En.resetLimits)} />
      </View>
      <View style={st.btnRow}><Btn t="Eliminar mis radares" kind="danger" onPress={() => E.radars.length && yes("¿Eliminar todos los radares que marcaste en este teléfono?", En.clearRadars)} /></View>
    </View>
  );
}

function About() {
  const S = E.S;
  return (
    <View style={[st.card, { padding: 14, gap: 10 }]}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <Image source={require("../../assets/icon.png")} style={{ width: 52, height: 52, borderRadius: 14 }} />
        <View><Text style={st.label}>Ramón {VERSION}</Text><Text style={st.hint}>Alertas de radares · con luz de tablero. App nativa.</Text></View>
      </View>
      <Text style={st.hint}>{S.alertMode === "speed" ? `Con un radar a menos de ${formatDistance(S.greenRange)}: verde si vas bien · naranja desde ${S.yellowMargin} km/h abajo del límite · rojo si te pasás del límite.` : `Verde: radar a menos de ${formatDistance(S.greenRange)} · Naranja: a menos de ${S.orangeRange} m · Rojo: vas a ${S.margin} km/h o menos del límite, o por encima.`}</Text>
      <Text style={st.hint}>Los avisos son preventivos. El GPS, el sentido y los datos pueden tener errores. Respetá siempre la señalización y no manipules el teléfono mientras manejás.</Text>
      <Text style={st.hint}>Datos: Ministerio de Transporte y Obras Públicas (MTOP, Uruguay) · Agencia Nacional de Seguridad Vial (ANSV, Argentina, CC BY 4.0) · © colaboradores de OpenStreetMap (ODbL). Tus radares y ajustes quedan solo en este teléfono. Clima para el paraguas: Open-Meteo (ubicación redondeada a ~1 km). Voz de prueba: ElevenLabs.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, height: 54, borderBottomWidth: 1, borderBottomColor: C.line },
  hbtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  htitle: { color: C.text, fontSize: 17, fontWeight: "700" },
  group: { color: C.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 8, marginTop: 6, marginLeft: 4 },
  card: { backgroundColor: C.panel, borderRadius: 18, borderWidth: 1, borderColor: C.line, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  sep: { borderTopWidth: 1, borderTopColor: C.line },
  icon: { fontSize: 20, width: 28, textAlign: "center" },
  label: { color: C.text, fontSize: 15.5, fontWeight: "600" },
  hint: { color: C.muted, fontSize: 13, marginTop: 3, lineHeight: 18 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2 },
  chipSm: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2 },
  chipOn: { backgroundColor: C.y, borderColor: C.y },
  chipTxt: { color: C.text, fontWeight: "600", fontSize: 14 },
  btnRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  btn: { flex: 1, minHeight: 46, borderRadius: 14, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  btnTxt: { color: C.text, fontSize: 15, fontWeight: "600", textAlign: "center" },
  bt: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.panel2, alignItems: "center", justifyContent: "center" },
  input: { marginVertical: 10, height: 46, borderRadius: 12, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, color: C.text, paddingHorizontal: 12, fontSize: 15 },
});
