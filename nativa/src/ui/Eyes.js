// Animaciones de ojos de la web (src/screen/anims), tal cual, dibujadas en un WebView transparente.
// Pasan cada `every` segundos mientras `active`; `nonce` distinto = pasala ya.
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import HTML from "../generated/anims-html.js";

export default function Eyes({ animKey = "ramon", every = 20, active = true, nonce = 0, extras = null, reacNonce = 0, style }) {
  const web = useRef(null), loaded = useRef(false), timer = useRef(null), p = useRef({});
  p.current = { animKey, every, active, extras };
  // Con una reacción (¡Zafaste!, susto...) se muestra siempre la cara de Ramón; si no, el estilo elegido con su accesorio.
  const play = () => {
    if (!loaded.current || !p.current.active) return;
    const ex = p.current.extras || {}, key = ex.reac ? "ramon" : p.current.animKey;
    web.current?.injectJavaScript(`window.ramonPlay(${JSON.stringify(key)}, ${JSON.stringify(ex)});true;`);
  };
  const stop = () => { clearTimeout(timer.current); web.current?.injectJavaScript("window.ramonStop&&window.ramonStop();true;"); };
  const schedule = (ms) => { clearTimeout(timer.current); timer.current = setTimeout(play, ms); };

  useEffect(() => { if (active) schedule(1200); else stop(); return () => clearTimeout(timer.current); }, [active, animKey, every]);
  useEffect(() => { if (nonce) play(); }, [nonce]);
  useEffect(() => { if (reacNonce && extras?.reac) play(); }, [reacNonce]);

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <WebView
        ref={web}
        source={{ html: HTML }}
        originWhitelist={["*"]}
        style={st.web}
        containerStyle={st.web}
        opaque={false}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
        onMessage={(e) => {
          const m = e.nativeEvent.data;
          if (m.startsWith("lista:")) { loaded.current = true; if (p.current.active) schedule(1200); }
          else if (m === "fin" && p.current.active) schedule(p.current.every * 1000);
        }}
      />
    </View>
  );
}
const st = StyleSheet.create({ web: { flex: 1, backgroundColor: "transparent" } });
