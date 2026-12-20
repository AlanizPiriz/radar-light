// Radar que gira con tu velocidad en el medio (igual que la web 1.4+).
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { C, alpha, stateColor } from "./theme.js";

// Barrido: 20 porciones finitas de 280° a 360° que se van haciendo más opacas (como el conic-gradient de la web).
function wedge(r, a0, a1) {
  const p = (a) => [r + r * Math.sin((a * Math.PI) / 180), r - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${r},${r} L${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1} Z`;
}
const SLICES = Array.from({ length: 20 }, (_, i) => { const a0 = 280 + i * 4; return { a0, a1: a0 + 4.3, k: (i + 1) / 20 }; });

export default function Scope({ size = 300, state = "", speed = null }) {
  const col = stateColor(state) || C.y, R = size / 2;
  const rot = useRef(new Animated.Value(0)).current, blip = useRef(new Animated.Value(0)).current;
  const dur = state === "red" ? 1400 : state === "orange" ? 2400 : 4000;

  useEffect(() => {
    rot.setValue(0);
    const a = Animated.loop(Animated.timing(rot, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, [dur]);
  useEffect(() => {
    if (!state) { blip.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(blip, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(blip, { toValue: 0.25, duration: dur * 0.5, useNativeDriver: true }),
      Animated.timing(blip, { toValue: 1, duration: dur * 0.4, useNativeDriver: true }),
    ]));
    a.start(); return () => a.stop();
  }, [state, dur]);

  const spin = rot.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <View style={[st.glow, { width: size, height: size, borderRadius: R, shadowColor: state ? col : "#000", shadowOpacity: state ? 0.45 : 0.6 }]}>
    <View style={[st.wrap, { width: size, height: size, borderRadius: R, borderColor: state ? alpha(col, 0.55) : "rgba(255,255,255,0.06)", borderWidth: state ? 2 : 1 }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="bg" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#18181c" /><Stop offset="0.62" stopColor="#111114" /><Stop offset="1" stopColor="#0c0c0e" /></RadialGradient>
        </Defs>
        <Circle cx={R} cy={R} r={R} fill="url(#bg)" />
        <Circle cx={R} cy={R} r={R * 0.68} stroke="rgba(255,255,255,0.07)" fill="none" />
        <Circle cx={R} cy={R} r={R * 0.36} stroke="rgba(255,255,255,0.07)" fill="none" />
        <Line x1={R} y1={0} x2={R} y2={size} stroke="rgba(255,255,255,0.04)" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: state === "red" ? 1 : 0.75, transform: [{ rotate: spin }] }]}>
        <Svg width={size} height={size}>
          <Defs><LinearGradient id="ln" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={col} /><Stop offset="1" stopColor={col} stopOpacity="0" /></LinearGradient></Defs>
          {SLICES.map((s, i) => <Path key={i} d={wedge(R, s.a0, s.a1)} fill={col} fillOpacity={0.55 * s.k * s.k} />)}
          <Path d={`M${R - 1},0 h2 v${R} h-2 Z`} fill="url(#ln)" />
        </Svg>
      </Animated.View>
      {!!state && <Animated.View style={[st.blip, { backgroundColor: col, shadowColor: col, left: size * 0.7, top: size * 0.24, opacity: blip }]} />}
      <View style={st.readout}>
        <Text style={[st.speed, { fontSize: size * 0.32 }, state === "red" && { color: C.r }]}>{speed == null ? "—" : Math.round(speed)}</Text>
        <Text style={st.kmh}>km/h</Text>
      </View>
    </View>
    </View>
  );
}
const st = StyleSheet.create({
  glow: { shadowOffset: { width: 0, height: 0 }, shadowRadius: 30, backgroundColor: "#0c0c0e", elevation: 12 },
  wrap: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  blip: { position: "absolute", width: 10, height: 10, borderRadius: 5, shadowOpacity: 1, shadowRadius: 7, shadowOffset: { width: 0, height: 0 } },
  readout: { alignItems: "center" },
  speed: { color: C.text, fontWeight: "700", letterSpacing: -3, fontVariant: ["tabular-nums"], includeFontPadding: false },
  kmh: { color: C.muted, fontSize: 13, fontWeight: "600", letterSpacing: 1.5, marginTop: 4 },
});
