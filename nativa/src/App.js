// Ramón · app nativa. Elige qué mostrar: bienvenida, pantalla principal o pantalla completa horizontal.
import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { E, boot, finishOnboarding, isNight } from "./engine.js";
import { useEngine } from "./ui/hooks.js";
import { C } from "./ui/theme.js";
import Main from "./ui/Main.js";
import Pantalla from "./ui/Pantalla.js";
import Menu from "./ui/Menu.js";
import Welcome from "./ui/Welcome.js";
import Toast from "./ui/Toast.js";

export default function App() {
  return <SafeAreaProvider><Root /></SafeAreaProvider>;
}

function Root() {
  useEngine();
  const { width, height } = useWindowDimensions();
  const [menu, setMenu] = useState(null); // null cerrado · "" índice · id de página
  const [, tick] = useState(0);
  useEffect(() => { boot(); const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t); }, []);

  // Pantalla siempre encendida mientras el GPS anda y la app está a la vista.
  const gpsOn = E.gps === "on" || E.gps === "wait";
  useEffect(() => {
    if (gpsOn) activateKeepAwakeAsync("ramon").catch(() => {}); else deactivateKeepAwake("ramon");
  }, [gpsOn]);
  useEffect(() => {
    const s = AppState.addEventListener("change", (st) => { if (st === "active" && (E.gps === "on" || E.gps === "wait")) activateKeepAwakeAsync("ramon").catch(() => {}); });
    return () => s.remove();
  }, []);

  if (!E.ready) return <View style={[st.root, { alignItems: "center", justifyContent: "center" }]}><ActivityIndicator color={C.y} /></View>;
  if (!E.S.onboarded) return <View style={st.root}><StatusBar style="light" /><Welcome onGo={finishOnboarding} /></View>;

  const landscape = width > height;
  const full = (landscape && E.S.screen) || !!E.demo;
  return (
    <View style={[st.root, full && { backgroundColor: "#000" }]}>
      <StatusBar style="light" hidden={full} />
      {full && landscape ? <Pantalla width={width} height={height} /> : <Main width={width} openMenu={(p = "") => setMenu(p)} />}
      {E.demo && !landscape && <View style={[st.rotate, { height: width * 0.46 }]}><Pantalla width={width} height={width * 0.46} /></View>}
      <Toast bottom={full ? 20 : 30} />
      {E.S.nightDim && isNight() && <View style={st.dim} pointerEvents="none" />}
      {menu !== null && <Menu page={menu || null} onPage={(p) => setMenu(p || "")} onClose={() => setMenu(null)} />}
    </View>
  );
}
const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000", opacity: 0.22 },
  rotate: { position: "absolute", left: 0, right: 0, top: "30%", borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#222" },
});
