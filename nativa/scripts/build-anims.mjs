// Arma src/generated/anims-html.js: una página con las 12 animaciones de ojos de la web (src/screen/anims),
// tal cual, para mostrarlas en la app nativa dentro de un WebView. Correr después de cambiar una animación:
//   npm run anims
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const r = await build({
  entryPoints: [path.join(aqui, "../../src/screen/anims/index.js")],
  bundle: true, format: "iife", globalName: "RamonAnims", write: false, minify: true, target: "es2020",
});
const js = r.outputFiles[0].text;
const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}canvas{width:100%;height:100%;display:block}</style></head>
<body><canvas id="c"></canvas><script>${js}
(function(){
  var A = RamonAnims.ANIMS, cv = document.getElementById("c"), ctx = cv.getContext("2d"), cur = null, raf = 0, cw = 0, ch = 0;
  function size(){ var r = Math.min(window.devicePixelRatio || 1, 3); cw = innerWidth; ch = innerHeight; cv.width = cw * r; cv.height = ch * r; ctx.setTransform(r,0,0,r,0,0); }
  function post(m){ try { window.ReactNativeWebView.postMessage(m); } catch(e){} }
  function frame(now){
    if (!cur) return;
    var t = now - cur.t0; ctx.clearRect(0,0,cw,ch);
    if (t >= cur.a.duration) { cur = null; post("fin"); return; }
    cur.a.draw(ctx, t, cw, ch, cur.seed); raf = requestAnimationFrame(frame);
  }
  window.ramonPlay = function(key, ex){ cancelAnimationFrame(raf); size(); RamonAnims.setExtras(ex || {}); cur = { a: A[key] || A.ramon || A.ojos, t0: performance.now(), seed: Math.random() }; raf = requestAnimationFrame(frame); };
  window.ramonStop = function(){ cancelAnimationFrame(raf); cur = null; ctx.clearRect(0,0,cw,ch); };
  addEventListener("resize", function(){ if (cur) size(); });
  post("lista:" + JSON.stringify(Object.keys(A).map(function(k){ return [k, A[k].nombre]; })));
})();
</script></body></html>`;
mkdirSync(path.join(aqui, "../src/generated"), { recursive: true });
writeFileSync(path.join(aqui, "../src/generated/anims-html.js"),
  "// Generado por scripts/build-anims.mjs a partir de src/screen/anims. No editar a mano.\nexport default " + JSON.stringify(html) + ";\n");
console.log("anims-html.js listo (" + Math.round(html.length / 1024) + " KB)");
