// Pantalla completa con el teléfono horizontal ("versión con pantalla"): negra, solo se enciende
// cerca de un radar; mientras tanto pasan los ojos de Ramón cada tanto para saber que está atento.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { E, light, tap, wrongWay, canWrongWay, startGps, stopDemo, currentExtras } from "../engine.js";
import { C, alpha, stateColor } from "./theme.js";
import { Bt, Pin, RadarCam } from "./icons.js";
import Eyes from "./Eyes.js";

const fmt = (m) => (m < 1000 ? [Math.round(m / 10) * 10 || Math.round(m), "m"] : [(m / 1000).toFixed(1), "km"]);
const clock = () => { const d = new Date(); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); };

export default function Pantalla({ width: W, height: H }) {
  const ins = useSafeAreaInsets();
  const [time, setTime] = useState(clock());
  useEffect(() => { const t = setInterval(() => setTime(clock()), 15000); return () => clearInterval(t); }, []);
  const demo = E.demo;
  const d = demo || (E.alert.radar ? { state: E.alert.state, dist: E.alert.dist, speed: E.current?.speedKmh, limit: E.alert.radar.limit, type: E.alert.radar.type, noSense: E.alert.radar.heading == null } : { state: "" });
  const on = !!d.state, col = stateColor(d.state) || C.y, vh = H / 100, vw = W / 100;
  const acc = E.gpsAcc, bars = demo ? 4 : E.gps !== "on" ? 0 : acc < 10 ? 4 : acc < 25 ? 3 : acc < 60 ? 2 : 1;
  const [dv, du] = fmt(d.dist || 0), mob = d.type === "mobile";
  const gpsOn = E.gps === "on" || E.gps === "wait";

  return (
    <View style={[st.scr]}>
      <Eyes animKey={E.S.anim} every={E.S.every} active={!on && (gpsOn || !!demo) && E.S.animations !== false} nonce={E.eyesNonce} extras={currentExtras()} reacNonce={E.reacNonce} />
      {on && (
        <View style={[StyleSheet.absoluteFill, { paddingTop: ins.top + 3 * vh, paddingBottom: 5 * vh, paddingLeft: ins.left + 5 * vw, paddingRight: ins.right + 5 * vw }]}>
          <View style={[st.led, { width: 28 * vw, left: 36 * vw, height: Math.max(6, 1.8 * vh), backgroundColor: col, shadowColor: col }]} />
          <View style={[st.topRow, { paddingBottom: 2 * vh }]}>
            <View style={[st.bars, { height: 4 * vh, gap: 0.6 * vh }]}>{[0.3, 0.55, 0.8, 1].map((k, i) => <View key={i} style={{ width: 0.9 * vh, height: `${k * 100}%`, borderRadius: 2, backgroundColor: i < bars ? "#fff" : "#444" }} />)}</View>
            <Text style={[st.topTxt, { fontSize: 5 * vh }]}>{time}</Text>
            <Bt size={5 * vh} color={light.connected || demo ? C.bt : "#444"} />
          </View>
          <View style={[st.body, { gap: 6 * vw }]}>
            <View style={[st.icon, { width: 52 * vh, height: 52 * vh, borderRadius: 26 * vh, borderWidth: 6.5 * vh }]}>
              {mob ? <Text style={{ fontSize: 22 * vh }}>🚓</Text> : <RadarCam size={32 * vh} />}
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[st.dist, { fontSize: 27 * vh }]} numberOfLines={1}>{dv}<Text style={{ fontSize: 13 * vh, fontWeight: "600" }}> {du}</Text></Text>
              <Text style={[st.kind, { fontSize: 7 * vh, marginTop: 1 * vh, marginBottom: 3.5 * vh }, d.state === "red" && { color: C.r, fontWeight: "700" }]}>{d.state === "red" ? "¡Reducí la velocidad!" : mob ? "Móvil / control" : "Radar fijo"}</Text>
              <View style={[st.row, { gap: 4 * vw }]}>
                <View style={[st.sign, { width: 24 * vh, height: 24 * vh, borderRadius: 12 * vh, borderWidth: 3 * vh }, d.limit == null && { borderColor: "#8F9994" }]}>
                  <Text style={{ fontSize: 10.5 * vh, fontWeight: "800", color: d.limit == null ? "#666" : "#111" }}>{d.limit ?? "?"}</Text>
                </View>
                <View style={{ width: 2, height: 16 * vh, backgroundColor: "rgba(255,255,255,0.35)" }} />
                <View style={{ alignItems: "center" }}>
                  <Text style={[st.speed, { fontSize: 15 * vh }, d.state === "red" && { color: C.r }]}>{d.speed == null ? "—" : Math.round(d.speed)}</Text>
                  <Text style={{ color: C.text, fontSize: 5.5 * vh, marginTop: vh }}>km/h</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      )}
      {!on && !gpsOn && !demo && (
        <View style={[st.idle, { bottom: 6 * vh }]}>
          <Text style={{ color: "#666", fontSize: 4.5 * vh }}>GPS apagado  </Text>
          <Pressable onPress={startGps} style={st.pillBtn}><Text style={{ color: "#ccc", fontSize: 4.5 * vh }}>Activar GPS</Text></Pressable>
        </View>
      )}
      {!demo && (
        <Pressable onPressIn={tap} style={[st.mark, { left: ins.left + 3 * vw, bottom: 4 * vh, width: (on ? 16 : 22) * vh, height: (on ? 16 : 22) * vh, borderRadius: 11 * vh, opacity: on ? 0.35 : 0.55 }]} accessibilityLabel="Marcar radar">
          <Pin size={7 * vh} />
          {!on && <Text style={{ color: "#ddd", fontSize: 3 * vh, fontWeight: "700", letterSpacing: 2 }}>MARCAR</Text>}
        </Pressable>
      )}
      {!demo && on && d.noSense && canWrongWay() && (
        <Pressable onPress={wrongWay} style={[st.pillBtn, { position: "absolute", right: ins.right + 3 * vw, bottom: 4 * vh, paddingVertical: 2 * vh, paddingHorizontal: 3 * vw }]}><Text style={{ color: C.text, fontSize: 4 * vh }}>✋ No es mi sentido</Text></Pressable>
      )}
      {!!demo && (
        <Pressable onPress={() => stopDemo()} style={[st.pillBtn, { position: "absolute", right: ins.right + 3 * vw, bottom: 5 * vh, paddingVertical: 1.5 * vh, paddingHorizontal: 2.5 * vw }]}><Text style={{ color: C.text, fontSize: 4 * vh }}>✕ Salir</Text></Pressable>
      )}
    </View>
  );
}
const st = StyleSheet.create({
  scr: { flex: 1, backgroundColor: "#000" },
  led: { position: "absolute", top: 0, borderBottomLeftRadius: 99, borderBottomRightRadius: 99, shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" },
  bars: { flexDirection: "row", alignItems: "flex-end", width: 60 },
  topTxt: { color: "#E9EEEB", fontWeight: "600" },
  body: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  icon: { backgroundColor: "#fff", borderColor: "#E3202B", alignItems: "center", justifyContent: "center", shadowColor: "#E3202B", shadowOpacity: 0.35, shadowRadius: 20 },
  dist: { color: C.text, fontWeight: "700", letterSpacing: -2, fontVariant: ["tabular-nums"] },
  kind: { color: "#EEF" },
  row: { flexDirection: "row", alignItems: "center" },
  sign: { backgroundColor: "#FBFBF8", borderColor: "#D9202B", alignItems: "center", justifyContent: "center" },
  speed: { color: C.text, fontWeight: "700", fontVariant: ["tabular-nums"] },
  idle: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", alignItems: "center" },
  pillBtn: { backgroundColor: "#151A18", borderWidth: 1, borderColor: "#333", borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  mark: { position: "absolute", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: "#111514", borderWidth: 1, borderColor: "#2A2F2D", zIndex: 2 },
});
