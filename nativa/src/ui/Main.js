// Pantalla principal (teléfono vertical): velocidad en el radar, tarjeta del radar, silenciar y MARCAR.
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDistance } from "../../../src/core/geo.js";
import { E, light, tap, undo, wrongWay, canWrongWay, setLimit, setSetting, startGps, toast } from "../engine.js";
import { C, alpha, stateColor } from "./theme.js";
import { Bell, BellOff, Bt, Cam, Gear, Warn } from "./icons.js";
import RamonFace from "./RamonFace.js";
import Scope from "./Scope.js";
import { heroTexts, kindText, gpsText, lightText } from "./texts.js";

const SPEEDS = [30, 45, 60, 75, 90, 110, 120];

export default function Main({ openMenu, width }) {
  const ins = useSafeAreaInsets();
  const S = E.S, { state, radar: r, dist } = E.alert, col = stateColor(state);
  const h = heroTexts(E);
  const [quick, setQuick] = useState(60);
  const [pressed, setPressed] = useState(false);
  const showLimitRow = !!r && (!!r.src || r.limit == null || r.limitSrc === "osm");
  const lst = light.status;

  const lightChip = () => {
    if (lst === "on" || lst === "lost") openMenu("light");
    else if (lst === "bt-off") toast("Prendé el Bluetooth del teléfono", "warn");
    else if (lst === "off") light.connect();
  };
  return (
    <View style={{ flex: 1, paddingTop: ins.top }}>
      <View style={st.top}>
        <View style={st.brand}><RamonFace size={E.acc ? 40 : 34} eye={col || C.eye} acc={E.acc} /><Text style={st.brandTxt}>Ramón</Text></View>
        <Pressable onPress={() => openMenu()} style={st.iconBtn} hitSlop={10} accessibilityLabel="Ajustes"><Gear color={C.text} /></Pressable>
      </View>
      <View style={st.strip}>
        <Pressable style={st.chip} onPress={() => (E.gps === "on" ? openMenu("gps") : startGps())}>
          <View style={[st.dot, E.gps === "on" && { backgroundColor: C.g }]} />
          <Text style={[st.chipTxt, E.gps === "on" && { color: C.text }]} numberOfLines={1}>{gpsText(E)}</Text>
        </Pressable>
        <Pressable style={[st.chip, lst === "off" && S.lightKnown && st.cta]} onPress={lightChip}>
          <Bt color={lst === "on" ? C.bt : lst === "off" && S.lightKnown ? C.y : C.muted} />
          <Text style={[st.chipTxt, lst === "on" && { color: C.text }, lst === "off" && S.lightKnown && { color: C.y }]} numberOfLines={1}>{lightText(lst, light.known)}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[st.main, { paddingBottom: ins.bottom + 24 }]}>
        <View style={st.hero}>
          <Scope size={Math.min(width * 0.78, 300)} state={state} speed={E.current?.speedKmh} />
          <Text style={[st.status, col && { color: col }]}>{h.title}</Text>
          <Text style={st.sub}>{h.desc}</Text>
          {!!h.pill && <Text style={st.pill}>{h.pill}</Text>}
        </View>

        <View style={[st.rcard, r && { borderColor: alpha(col || C.y, 0.45) }]}>
          <View style={[st.rcIcon, r && { backgroundColor: col || C.y }]}>
            {r?.type === "mobile" ? <Text style={{ fontSize: 24 }}>🚓</Text> : <Cam color={r ? "#111" : C.muted} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.rcKind}>{kindText(r)}</Text>
            <Text style={st.rcSub}>{r ? `A ${formatDistance(dist)} · Límite ${r.limit != null ? r.limit + " km/h" : "sin dato"}` : "Ramón está atento"}</Text>
          </View>
          {!!r && <View style={[st.sign, r.limit == null && st.signUnknown]}><Text style={[st.signTxt, r.limit == null && { color: "#666" }]}>{r.limit ?? "?"}</Text></View>}
        </View>

        <View style={st.actions}>
          <Pressable style={[st.round, S.mute && { borderColor: alpha(C.o, 0.5) }]} onPress={() => { setSetting("mute", !S.mute); toast(!S.mute ? "🔔 Pitidos activados" : "🔕 Pitidos silenciados", "info"); }} accessibilityLabel={S.mute ? "Activar pitidos" : "Silenciar pitidos"}>
            {S.mute ? <BellOff color={C.o} /> : <Bell color={C.text} />}
          </Pressable>
          <View style={st.markRing}>
            <Pressable onPressIn={() => { setPressed(true); tap(); }} onPressOut={() => setPressed(false)} style={[st.mark, pressed && st.markPressed]} accessibilityLabel="Marcar radar">
              <Warn /><Text style={st.markTxt}>MARCAR</Text>
            </Pressable>
          </View>
        </View>
        {canWrongWay() && <Pressable style={st.wide} onPress={wrongWay}><Text style={st.wideTxt}>✋ No es mi sentido</Text></Pressable>}
        {showLimitRow && (
          <View style={st.limitRow}>
            <Text style={st.limitLbl}>Límite de este radar</Text>
            <View style={st.limitChips}>
              {SPEEDS.map((v) => <Pressable key={v} onPress={() => setQuick(v)} style={[st.lchip, quick === v && st.lchipOn]}><Text style={[st.lchipTxt, quick === v && { color: "#111" }]}>{v}</Text></Pressable>)}
            </View>
            <Pressable style={st.secondary} onPress={() => setLimit(quick)}><Text style={st.secondaryTxt}>Fijar {quick} km/h</Text></Pressable>
          </View>
        )}
        <Text style={st.help}>Tocá MARCAR: 1 toque = 📷 radar fijo · 2 toques rápidos = 🚓 móvil o control (vence en 4 h). Se guarda donde estabas.</Text>
        {!!E.message && <Text style={st.msg}>{E.message}</Text>}
        <Text style={st.footer}>Avisos preventivos. Respetá siempre la señalización y no manipules el teléfono mientras manejás.</Text>
      </ScrollView>
    </View>
  );
}

export const st = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 8 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandTxt: { color: C.text, fontSize: 22, fontWeight: "700" },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  strip: { flexDirection: "row", gap: 10, paddingHorizontal: 16, marginBottom: 6 },
  chip: { flex: 1, height: 42, borderRadius: 99, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  cta: { borderColor: alpha(C.y, 0.5) },
  chipTxt: { color: C.muted, fontSize: 13.5, fontWeight: "600" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#5a5a62" },
  main: { paddingHorizontal: 16, paddingTop: 10 },
  hero: { alignItems: "center", paddingTop: 6 },
  status: { color: C.muted, fontSize: 14, fontWeight: "800", letterSpacing: 2.5, marginTop: 18 },
  sub: { color: C.sub, fontSize: 13, marginTop: 6, textAlign: "center" },
  pill: { color: C.muted, fontSize: 11, fontWeight: "600", borderWidth: 1, borderColor: C.line2, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, marginTop: 12, overflow: "hidden" },
  rcard: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 18, padding: 14, paddingHorizontal: 16, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 22 },
  rcIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.panel2, alignItems: "center", justifyContent: "center" },
  rcKind: { color: C.text, fontSize: 16, fontWeight: "600" },
  rcSub: { color: C.muted, fontSize: 13, marginTop: 3, fontVariant: ["tabular-nums"] },
  sign: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#FBFBF8", borderWidth: 6, borderColor: "#D9202B", alignItems: "center", justifyContent: "center" },
  signUnknown: { borderColor: "#8F9994" },
  signTxt: { color: "#111", fontSize: 21, fontWeight: "800", letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginHorizontal: 6 },
  round: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  markRing: { width: 118, height: 118, borderRadius: 59, backgroundColor: "#17171a", borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center", shadowColor: C.y, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  mark: { width: 104, height: 104, borderRadius: 52, backgroundColor: C.y, alignItems: "center", justifyContent: "center", gap: 2, borderTopWidth: 2, borderTopColor: "#FFD04A" },
  markPressed: { transform: [{ scale: 0.94 }], backgroundColor: "#E09E00" },
  markTxt: { color: "#141414", fontSize: 12, fontWeight: "800", letterSpacing: 1.7 },
  wide: { height: 52, borderRadius: 99, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center", marginTop: 16 },
  wideTxt: { color: C.text, fontSize: 15, fontWeight: "600" },
  limitRow: { marginTop: 14, padding: 14, borderRadius: 18, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  limitLbl: { color: C.muted, fontSize: 13, marginBottom: 8 },
  limitChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  lchip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2 },
  lchipOn: { backgroundColor: C.y, borderColor: C.y },
  lchipTxt: { color: C.text, fontWeight: "700" },
  secondary: { marginTop: 10, height: 46, borderRadius: 14, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  secondaryTxt: { color: C.text, fontSize: 15, fontWeight: "600" },
  help: { color: C.muted, fontSize: 12, marginTop: 18, textAlign: "center", lineHeight: 18 },
  msg: { color: C.o, fontSize: 13, marginTop: 12, textAlign: "center" },
  footer: { color: "#5c5c63", fontSize: 11, marginTop: 18, textAlign: "center", lineHeight: 16 },
});
