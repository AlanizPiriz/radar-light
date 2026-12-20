// Bienvenida (solo la primera vez). Al tocar Empezar, iOS pide la ubicación y el Bluetooth.
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { C } from "./theme.js";

const STEPS = [
  ["📍", "Ubicación", "Para saber qué radar tenés adelante. Elegí “Al usar la app” y después “Cambiar a Siempre”, así te avisa con la pantalla apagada. No sale de tu teléfono."],
  ["💡", "Luz de tablero (opcional)", "Verde si vas bien, naranja cerca del límite, rojo si te pasaste. Se conecta sola."],
  ["🔘", "Botón MARCAR", "1 toque radar fijo · 2 toques móvil o control."],
];
export default function Welcome({ onGo }) {
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <Image source={require("../../assets/icon.png")} style={st.icon} />
      <Text style={st.h1}>Ramón</Text>
      <Text style={st.p}>Ramón te avisa antes de cada radar, sin mirar el mapa.</Text>
      {STEPS.map(([i, t, s]) => (
        <View key={t} style={st.step}><Text style={{ fontSize: 22 }}>{i}</Text><View style={{ flex: 1 }}><Text style={st.t}>{t}</Text><Text style={st.s}>{s}</Text></View></View>
      ))}
      <Pressable style={st.go} onPress={onGo}><Text style={st.goTxt}>Empezar</Text></Pressable>
      <Text style={st.fine}>Los avisos son preventivos y pueden tener errores. Respetá siempre la señalización.</Text>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 22, paddingVertical: 60 },
  icon: { width: 96, height: 96, borderRadius: 24, alignSelf: "center" },
  h1: { color: C.text, fontSize: 26, fontWeight: "700", textAlign: "center", marginTop: 16 },
  p: { color: C.muted, fontSize: 16, textAlign: "center", marginTop: 8, marginBottom: 18 },
  step: { flexDirection: "row", gap: 12, padding: 14, backgroundColor: C.panel, borderRadius: 16, borderWidth: 1, borderColor: C.line, marginBottom: 10 },
  t: { color: C.text, fontSize: 15, fontWeight: "600" },
  s: { color: C.muted, fontSize: 13, marginTop: 2, lineHeight: 18 },
  go: { backgroundColor: C.y, borderRadius: 16, height: 54, alignItems: "center", justifyContent: "center", marginTop: 12 },
  goTxt: { color: "#141414", fontSize: 17, fontWeight: "700" },
  fine: { color: "#66666e", fontSize: 12, textAlign: "center", marginTop: 14 },
});
