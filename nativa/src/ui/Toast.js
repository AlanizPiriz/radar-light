import { Pressable, StyleSheet, Text, View } from "react-native";
import { E, undo, answerAsk } from "../engine.js";
import { C, alpha } from "./theme.js";

const COL = { fixed: C.g, mobile: C.o, warn: C.r, info: C.y };
export default function Toast({ bottom = 30 }) {
  if (E.ask) return (
    <View style={[st.t, { bottom, borderColor: alpha(C.o, 0.8) }]}>
      <Text style={st.txt}>🚓 ¿Sigue ahí el control? Tocá Sí o apretá el botón de la luz</Text>
      <Pressable onPress={() => answerAsk(true)} hitSlop={10} style={st.yes}><Text style={st.yesTxt}>Sí</Text></Pressable>
      <Pressable onPress={() => answerAsk(false)} hitSlop={10}><Text style={st.undo}>No</Text></Pressable>
    </View>
  );
  const t = E.toast;
  if (!t) return null;
  const c = COL[t.kind] || C.y;
  return (
    <View style={[st.t, { bottom, borderColor: alpha(c, 0.55) }]} pointerEvents="box-none">
      <Text style={st.txt}>{t.text}</Text>
      {t.undo && <Pressable onPress={undo} hitSlop={10}><Text style={st.undo}>Deshacer</Text></Pressable>}
    </View>
  );
}
const st = StyleSheet.create({
  t: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#1c1c20", borderWidth: 1, borderRadius: 16, padding: 14, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 16, zIndex: 50, elevation: 10 },
  txt: { flex: 1, color: C.text, fontSize: 15, fontWeight: "600" },
  undo: { color: C.y, fontWeight: "700", fontSize: 15 },
  yes: { backgroundColor: C.o, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6 },
  yesTxt: { color: "#111", fontWeight: "800", fontSize: 15 },
});
