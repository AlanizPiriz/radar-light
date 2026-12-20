import { Pressable, StyleSheet, Text, View } from "react-native";
import { E, undo } from "../engine.js";
import { C, alpha } from "./theme.js";

const COL = { fixed: C.g, mobile: C.o, warn: C.r, info: C.y };
export default function Toast({ bottom = 30 }) {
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
});
