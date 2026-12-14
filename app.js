const $=id=>document.getElementById(id),STORAGE="radarlight-radars-v2",GREEN_RANGE=500,ORANGE_RANGE=150,MARGIN=5,MOBILE_TTL=4*60*60*1000;
// Botón de marcado (simula el botón físico): 1 toque = radar fijo, 2 toques = radar móvil / control policial
// Límite desde OpenStreetMap (maxspeed de la calle/ruta más cercana), con caché en el teléfono
const OVERPASS="https://overpass-api.de/api/interpreter",OSMLIM="radarlight-osmlimits-v1";
let osmLim=(()=>{try{return JSON.parse(localStorage.getItem(OSMLIM)||"{}")}catch{return{}}})(),osmPending=new Set();
function segDist(p,a,b){const k=Math.cos(rad(p.lat)),ax=(a.lon-p.lon)*k,ay=a.lat-p.lat,bx=(b.lon-p.lon)*k,by=b.lat-p.lat,dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L)):0;return Math.hypot(ax+t*dx,ay+t*dy)*111320}
function parseSpeed(v){const m=/^\s*(\d{2,3})\s*$/.exec(v||"");return m?Number(m[1]):null}
async function osmMaxspeed(p,heading){
  const q=`[out:json][timeout:8];way(around:35,${p.lat.toFixed(6)},${p.lon.toFixed(6)})[highway][maxspeed];out tags geom;`,ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000);
  try{const d=await(await fetch(OVERPASS+"?data="+encodeURIComponent(q),{signal:ctl.signal})).json();let best=null;
    for(const w of d.elements||[]){const v=parseSpeed(w.tags?.maxspeed),g=w.geometry||[];if(!v)continue;
      for(let i=1;i<g.length;i++){const a={lat:g[i-1].lat,lon:g[i-1].lon},b={lat:g[i].lat,lon:g[i].lon};let s=segDist(p,a,b);
        // Si sabemos el rumbo, castigar tramos que no van en esa dirección (calles transversales)
        if(heading!=null){const br=bearing(a,b);if(Math.min(angleDiff(br,heading),angleDiff((br+180)%360,heading))>40)s+=100}
        if(!best||s<best.s)best={s,v}}}
    return best&&best.s<60?best.v:0}
  catch{return null}finally{clearTimeout(t)}}
function lookupLimit(r){if(osmPending.has(r.id)||!navigator.onLine)return;osmPending.add(r.id);osmMaxspeed(r,r.heading).then(v=>{osmPending.delete(r.id);if(v==null)return;osmLim[r.id]=v;localStorage.setItem(OSMLIM,JSON.stringify(osmLim));const own=radars.find(x=>x.id===r.id);if(own&&own.limit==null&&v){own.limit=v;own.limitSrc="osm";save();if(lastMark===own.id)flash(`${own.type==="mobile"?"🚓 Móvil / control":"📷 Radar fijo"} marcado · ${v} km/h (OSM)`,own.type)}evaluate()})}
// Sentidos aprendidos: radares sin sentido que el usuario marcó como "no es mi sentido" (guarda los rumbos a ignorar)
const WRONG="radarlight-wrongway-v1";let wrong=(()=>{try{return JSON.parse(localStorage.getItem(WRONG)||"{}")}catch{return{}}})(),lastWrong=null;
function saveWrong(){localStorage.setItem(WRONG,JSON.stringify(wrong));renderOfficial()}
const TAP_WINDOW=600,UNDO_MS=10000,SPEEDS=[30,45,60,75,90,105,110,120];
let tapCount=0,tapTimer=null,tapSnap=null,undoTimer=null,lastMark=null;
// Filtro de rumbo
// Base oficial (MTOP / OSM) incluida en la app
const DATA_URL="radars-uy.json",LIMITS="radarlight-limits-v1",DEDUP=60;
// Radares sin sentido: máximo desvío lateral respecto de tu línea de marcha (metros fijos + metros por cada metro de distancia)
const NOSENSE_LANE=25,NOSENSE_PER_M=0.06;
const MIN_SPEED=8,SAME_WAY=45,LANE=30,LANE_PER_M=0.05,PASSING=40;
let official=[],officialVersion=null,limits=loadLimits(),active=null,current=null,watchId=null,radars=loadRadars(),anchor=null,lastHeading=null,wakeLock=null;
function loadRadars(){try{const a=JSON.parse(localStorage.getItem(STORAGE)||"[]"),n=Date.now(),v=a.filter(r=>r.type!=="mobile"||n-r.createdAt<MOBILE_TTL);localStorage.setItem(STORAGE,JSON.stringify(v));return v}catch{return[]}}
function loadLimits(){try{return JSON.parse(localStorage.getItem(LIMITS)||"{}")}catch{return{}}}
// Radares del usuario + base oficial. Si el usuario marcó uno a menos de 60 m, manda el suyo (tiene sentido y límite).
function allRadars(){const o=official.filter(b=>!radars.some(u=>distance(u,b)<DEDUP)).map(b=>limits[b.id]?{...b,limit:limits[b.id]}:b.limit==null&&osmLim[b.id]?{...b,limit:osmLim[b.id],limitSrc:"osm"}:b);return radars.concat(o)}
async function loadOfficial(){try{const r=await fetch(DATA_URL,{cache:"no-cache"}),d=await r.json();official=(d.radars||[]).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));officialVersion=d.version||null}catch{official=[]}renderOfficial();evaluate()}
function renderOfficial(){const n=Object.keys(limits).length;$("official").textContent=official.length?`Base cargada: ${official.length} radares fijos (MTOP ${official.filter(x=>x.src==="mtop").length} · OpenStreetMap ${official.filter(x=>x.src!=="mtop").length}${officialVersion?" · "+officialVersion:""}). Los que no traen límite avisan si están adelante; el rojo se activa cuando les fijás el límite.${n?` Límites fijados por vos: ${n}.`:""}${Object.keys(wrong).length?` Sentidos aprendidos: ${Object.keys(wrong).length}.`:""}`:"Base oficial no disponible."}
function save(){localStorage.setItem(STORAGE,JSON.stringify(radars));renderRadars()}
function rad(x){return x*Math.PI/180}
function distance(a,b){const R=6371000,dl=rad(b.lat-a.lat),dn=rad(b.lon-a.lon),x=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))}
function bearing(a,b){const p1=rad(a.lat),p2=rad(b.lat),dl=rad(b.lon-a.lon),y=Math.sin(dl)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);return(Math.atan2(y,x)*180/Math.PI+360)%360}
function angleDiff(a,b){return Math.abs(((a-b+540)%360)-180)}
function fmtDist(m){return m<1000?`${Math.round(m)} m`:`${(m/1000).toFixed(1)} km`}
function renderRadars(){$("count").textContent=`(${radars.length})`;if(!radars.length){$("radars").innerHTML='<p class="hint">Todavía no agregaste radares.</p>';return}$("radars").innerHTML="";[...radars].reverse().forEach(r=>{const e=document.createElement("div");e.className="radar";const l=document.createElement("div"),s=document.createElement("strong"),t=document.createElement("small");s.textContent=r.type==="fixed"?"📷 Radar fijo":"🚓 Móvil / control";t.textContent=`${r.heading==null?"SIN SENTIDO, volvé a cargarlo · ":""}${new Date(r.createdAt).toLocaleString([], {day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})} · ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}${r.note?" · "+r.note:""}${r.type==="mobile"?" · vence "+new Date(r.createdAt+MOBILE_TTL).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}):""}`;l.append(s,t);const c=document.createElement("div");c.className="ctl";const sel=document.createElement("select");sel.setAttribute("aria-label","Límite");[["","Límite ?"],...SPEEDS.map(v=>[v,v+" km/h"])].forEach(([v,txt])=>{const o=document.createElement("option");o.value=v;o.textContent=txt;if((r.limit??"")==v)o.selected=true;sel.append(o)});sel.onchange=()=>{r.limit=sel.value?Number(sel.value):null;delete r.limitSrc;save();evaluate()};const b=document.createElement("button");b.className="danger";b.textContent="Eliminar";b.onclick=()=>{radars=radars.filter(x=>x.id!==r.id);save();evaluate()};c.append(sel,b);e.append(l,c);$("radars").append(e)})}
function setState(c,t,d,m){lCode={green:1,orange:2,red:3}[c]||0;if(typeof lightSend==="function")lightSend();$("hero").className="hero"+(c?" "+c:"");$("status").textContent=t;$("description").textContent=d;$("mode").textContent=m}
// Último rumbo confiable: solo cambia en movimiento, así se conserva al frenar.
function updateHeading(c){
  const here={lat:c.latitude,lon:c.longitude};
  if(!anchor){anchor=here}
  const moved=distance(anchor,here),slow=c.speed!=null&&c.speed*3.6<MIN_SPEED;
  if(!slow&&c.speed!=null&&Number.isFinite(c.heading)&&c.heading>=0){lastHeading=c.heading;anchor=here}
  else if(moved>10){if(!slow)lastHeading=bearing(anchor,here);anchor=here}
  return lastHeading;
}
// ¿Este radar corresponde a la calle y al sentido en que voy?
function applies(r,d){
  if(current.heading==null)return false;
  const toRadar=bearing(current,r);
  // Radares viejos, guardados sin sentido: solo se mira que estén adelante.
  if(r.heading==null){
    if((wrong[r.id]||[]).some(h=>angleDiff(current.heading,h)<=SAME_WAY))return false; // le enseñaste que no es para este sentido
    if(d<=PASSING)return true; // pasando por el radar
    const off=angleDiff(current.heading,toRadar);
    if(off>=90)return false; // quedó atrás
    // Tiene que estar sobre tu línea de marcha: un radar en una calle paralela queda a un costado y se descarta
    return d*Math.sin(rad(off))<=NOSENSE_LANE+d*NOSENSE_PER_M;
  }
  if(angleDiff(current.heading,r.heading)>SAME_WAY)return false; // transversal o mano contraria
  if(d<=PASSING)return true; // pasando por el radar
  const off=angleDiff(toRadar,r.heading);
  if(off>=90)return false; // ya quedó atrás
  const side=d*Math.sin(rad(off)); // metros al costado de la línea del radar
  return side<=LANE+d*LANE_PER_M; // paralela
}
function evaluate(){
  if(!current)return;
  const list=allRadars().map(r=>({r,d:distance(current,r)})).filter(({r,d})=>d<=GREEN_RANGE&&applies(r,d)).sort((a,b)=>a.d-b.d);
  $("speed").textContent=current.speedKmh==null?"—":Math.round(current.speedKmh);
  if(!list.length){active=null;$("wrongWay").hidden=true;$("sign").hidden=true;$("limitRow").hidden=true;$("limit").textContent="—";$("distance").textContent="—";$("heroDist").hidden=true;setState("","EN ESPERA","Sin radares detectados por delante a menos de 500 metros","Luz apagada");window.RLScreen?.update({state:"",speed:current.speedKmh});return}
  const over=({r})=>r.limit!=null&&current.speedKmh!=null&&current.speedKmh>=r.limit-MARGIN;
  const hit=list.find(over)||list[0],{r,d}=hit;
  active=r;$("wrongWay").hidden=r.heading!=null;if(r.limit==null&&!(r.id in osmLim))lookupLimit(r);$("sign").hidden=false;$("signVal").textContent=r.limit??"?";$("sign").classList.toggle("unknown",r.limit==null);$("limitRow").hidden=!(r.src||r.limit==null||r.limitSrc==="osm");$("limit").textContent=r.limit!=null?r.limit+" km/h":"Sin dato";const ok=r.src?"Venís bien · "+r.note:"Venís bien";$("distance").textContent=fmtDist(d);$("heroDist").hidden=false;$("heroDistVal").textContent=fmtDist(d);
  if(over(hit))setState("red","VELOCIDAD ALTA","Reducí la velocidad de forma segura","ROJO · alerta preventiva");
  else if(d<=ORANGE_RANGE)setState("orange","RADAR PRÓXIMO",ok,"NARANJA · 150 m");
  else setState("green","RADAR ADELANTE",ok,"VERDE · 500 m");
  // Pantalla completa (horizontal): solo se enciende con un radar adelante
  window.RLScreen?.update({state:over(hit)?"red":d<=ORANGE_RANGE?"orange":"green",speed:current.speedKmh,limit:r.limit,dist:d,type:r.type||"fixed",noSense:r.heading==null});
}
// Mantener la pantalla encendida mientras el GPS está activo
async function keepAwake(){try{wakeLock=await navigator.wakeLock?.request("screen")}catch{}}
function releaseAwake(){wakeLock?.release().catch(()=>{});wakeLock=null}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&watchId!==null)keepAwake()});
function startGPS(){if(!navigator.geolocation){$("message").textContent="Este navegador no ofrece geolocalización.";return}if(!isSecureContext){$("message").textContent="El GPS requiere HTTPS.";return}if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null;releaseAwake();anchor=null;lastHeading=null;current=null;$("start").textContent="Activar GPS";$("message").textContent="GPS pausado.";window.RLScreen?.setGps(false);window.RLScreen?.update({state:""});return}$("message").textContent="Solicitando permiso de ubicación…";watchId=navigator.geolocation.watchPosition(p=>{const c=p.coords,n={lat:c.latitude,lon:c.longitude},h=updateHeading(c);current={...n,heading:h,speedKmh:c.speed==null?null:Math.max(0,c.speed*3.6),accuracy:c.accuracy};window.RLScreen?.setGps(true,c.accuracy);$("message").textContent=`GPS activo · precisión aproximada ${Math.round(c.accuracy)} m${h==null?" · rumbo no disponible":""}`;evaluate()},e=>{$("message").textContent=({1:"Permiso de ubicación denegado. Revisá Ajustes de Safari.",2:"No se pudo determinar la ubicación.",3:"Se agotó el tiempo para obtener GPS."})[e.code]||e.message;if(watchId!==null)navigator.geolocation.clearWatch(watchId);watchId=null;releaseAwake();$("start").textContent="Activar GPS";window.RLScreen?.setGps(false)},{enableHighAccuracy:true,maximumAge:1000,timeout:20000});$("start").textContent="Pausar GPS";keepAwake()}
// ---- Botón de marcado ----
function newId(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()}
function buzz(p){try{navigator.vibrate?.(p)}catch{}}
function flash(text,cls){const t=$("toast");t.className="toast show "+(cls||"");$("toastText").textContent=text;$("undo").hidden=!(lastMark||lastWrong);clearTimeout(undoTimer);undoTimer=setTimeout(()=>{t.className="toast";lastMark=null;lastWrong=null},(lastMark||lastWrong)?UNDO_MS:3000)}
function tap(){lastWrong=null;
  // La posición y el rumbo se toman en el PRIMER toque: es donde estaba el radar.
  if(tapCount===0){if(!current){buzz(200);flash("Activá el GPS para marcar radares","warn");return}tapSnap={...current}}
  tapCount++;$("mark").classList.add("pressed");setTimeout(()=>$("mark").classList.remove("pressed"),120);buzz(30);
  clearTimeout(tapTimer);
  if(tapCount>=2){finishTap();return}
  tapTimer=setTimeout(finishTap,TAP_WINDOW);
}
function finishTap(){clearTimeout(tapTimer);const type=tapCount>=2?"mobile":"fixed",snap=tapSnap;tapCount=0;tapSnap=null;mark(type,snap)}
function mark(type,snap){
  if(snap.heading==null){buzz(200);flash("Sin rumbo todavía: avanzá unos metros y volvé a marcar","warn");return}
  // ¿Ya hay uno mío del mismo tipo y sentido acá? Entonces se renueva en vez de duplicarlo.
  const dup=radars.find(r=>r.type===type&&distance(r,snap)<DEDUP&&(r.heading==null||angleDiff(r.heading,snap.heading)<=SAME_WAY));
  if(dup){dup.createdAt=Date.now();if(dup.heading==null)dup.heading=snap.heading;save();lastMark=null;buzz([40,60,40]);flash(type==="mobile"?"Control ya marcado: se renovó el vencimiento":"Ese radar ya estaba marcado","info");evaluate();return}
  // Límite: si hay un radar de la base cerca con límite conocido, se copia; si no, queda "?" para completarlo después.
  const near=official.map(b=>({b,d:distance(b,snap)})).filter(x=>x.d<DEDUP).sort((a,b)=>a.d-b.d)[0],lim=near?(limits[near.b.id]||near.b.limit||null):null;
  const r={id:newId(),type,heading:snap.heading,lat:snap.lat,lon:snap.lon,limit:lim,note:"",createdAt:Date.now(),via:"boton"};
  radars.push(r);save();lastMark=r.id;if(lim==null)lookupLimit(r);buzz(type==="mobile"?[60,80,60]:80);
  flash(type==="mobile"?"🚓 Móvil / control marcado · vence en 4 h":`📷 Radar fijo marcado${lim?` · ${lim} km/h`:" · buscando límite…"}`,type);evaluate();
}
function undo(){if(lastWrong){const {id,h}=lastWrong;wrong[id]=(wrong[id]||[]).filter(x=>x!==h);if(!wrong[id].length)delete wrong[id];lastWrong=null;saveWrong();evaluate();flash("Listo, vuelve a avisar","info");return}if(!lastMark)return;radars=radars.filter(r=>r.id!==lastMark);lastMark=null;save();evaluate();flash("Marca deshecha","info")}
$("mark").addEventListener("pointerdown",e=>{e.preventDefault();tap()});
$("mark").addEventListener("contextmenu",e=>e.preventDefault());
$("undo").onclick=undo;
$("wrongWay").onclick=()=>{if(!active||active.heading!=null||current?.heading==null)return;const h=Math.round(current.heading);wrong[active.id]=[...(wrong[active.id]||[]),h];lastWrong={id:active.id,h};lastMark=null;saveWrong();buzz([40,60,40]);flash("✋ No te aviso más este radar en este sentido","info");$("undo").hidden=false;clearTimeout(undoTimer);undoTimer=setTimeout(()=>{$("toast").className="toast";lastWrong=null},UNDO_MS);evaluate()};
// Un botón Bluetooth tipo "disparador de selfie" o un teclado mandan Enter / espacio: se toman como el botón físico.
document.addEventListener("keydown",e=>{if(e.repeat||/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||""))return;if(e.key===" "||e.key==="Enter"||e.key==="MediaPlayPause"){e.preventDefault();tap()}});
$("start").onclick=startGPS;$("add").onclick=()=>{if(!current){$("message").textContent="Primero activá el GPS y esperá a obtener tu ubicación.";return}if(current.heading==null){$("message").textContent="Todavía no tengo el rumbo. Avanzá unos metros y volvé a intentar.";return}radars.push({heading:current.heading,id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type:$("type").value,limit:Number($("limitInput").value),via:"form",note:$("direction").value.trim(),lat:current.lat,lon:current.lon,createdAt:Date.now()});save();$("direction").value="";$("message").textContent="Radar guardado en este dispositivo.";evaluate()};
$("setLimit").onclick=()=>{if(!active)return;const v=Number($("quickLimit").value);if(!active.src){const own=radars.find(x=>x.id===active.id);if(own){own.limit=v;delete own.limitSrc;save();$("message").textContent=`Límite ${v} km/h guardado para tu radar.`;evaluate()}return}limits[active.id]=v;localStorage.setItem(LIMITS,JSON.stringify(limits));$("message").textContent=`Límite ${v} km/h guardado para este radar oficial.`;renderOfficial();evaluate()};
$("clear").onclick=()=>{if(radars.length&&confirm("¿Eliminar todos los radares guardados en este teléfono?")){radars=[];save();evaluate()}};
// Safari iOS no ofrece un sensor de luz ambiental general para PWA: brillo automático aproximado por horario.

// ---- Luz de tablero por Bluetooth (ESP32 "RadarLight"). En iPhone: abrir la app con Bluefy ----
const LIGHT={svc:"7a6b0001-5f2c-4d8e-9b1a-52adf0c0ffee",state:"7a6b0002-5f2c-4d8e-9b1a-52adf0c0ffee",btn:"7a6b0003-5f2c-4d8e-9b1a-52adf0c0ffee"};
let lDev=null,lState=null,lCode=0,lSent=null,lBusy=false,lWanted=false;
function lightWarn(t){lastMark=null;lastWrong=null;flash(t,"warn");$("message").textContent=t}
function lightUI(txt,on){$("lightBtn").textContent=on?"💡 Luz conectada · desconectar":"💡 Conectar luz";$("lightBtn").classList.toggle("on",!!on);$("lightDot").hidden=!on;window.RLScreen?.setLight(on);if(txt)$("message").textContent=txt}
async function lightSend(force){
  if(!lState||lBusy)return;const bright=document.body.classList.contains("dim")?40:200,pkt=[lCode,bright,0],key=pkt.join();
  if(!force&&key===lSent)return;lBusy=true;
  try{const d=new Uint8Array(pkt);if(lState.writeValueWithoutResponse)await lState.writeValueWithoutResponse(d);else await lState.writeValue(d);lSent=key}catch{}finally{lBusy=false}
}
function lightButton(e){const v=new Uint8Array(e.target.value.buffer)[0];
  if(v===1||v===2){if(!current){flash("Activá el GPS para marcar radares","warn");return}lastWrong=null;mark(v===2?"mobile":"fixed",{...current})}
  else if(v===3){if(!$("wrongWay").hidden)$("wrongWay").click();else flash("No hay radar sin sentido para descartar","info")}}
async function lightLink(){
  const gatt=await lDev.gatt.connect(),svc=await gatt.getPrimaryService(LIGHT.svc);
  lState=await svc.getCharacteristic(LIGHT.state);const b=await svc.getCharacteristic(LIGHT.btn);
  b.addEventListener("characteristicvaluechanged",lightButton);await b.startNotifications();
  lSent=null;lightUI("Luz conectada.",true);lightSend(true)}
async function lightConnect(){
  if(lState){lWanted=false;try{lDev.gatt.disconnect()}catch{}lState=null;lightUI("Luz desconectada.",false);return}
  if(!navigator.bluetooth){lightWarn("Este navegador no tiene Bluetooth. En iPhone abrí la app con Bluefy (no Safari ni el ícono de inicio).");return}
  try{lDev=await navigator.bluetooth.requestDevice({filters:[{services:[LIGHT.svc]}]});lWanted=true;
    lDev.addEventListener("gattserverdisconnected",()=>{lState=null;lightUI("Se perdió la luz, reconectando…",false);if(lWanted)setTimeout(lightRetry,1500)});
    lightUI("Conectando la luz…",false);await lightLink()}
  catch(e){lightUI("",false);lightWarn(e&&e.name==="NotFoundError"?"No elegiste ninguna luz.":"No pude conectar la luz: "+(e?.message||e))}}
async function lightRetry(){if(!lWanted||lState||!lDev)return;try{await lightLink()}catch{setTimeout(lightRetry,4000)}}
$("lightBtn").onclick=lightConnect;
setInterval(()=>lightSend(true),3000); // latido: si la luz no recibe nada en 20 s se pone en azul
function autoDim(){const h=new Date().getHours();document.body.classList.toggle("dim",h>=20||h<7)}autoDim();setInterval(autoDim,60000);
// Vencer radares móviles aunque la app siga abierta
setInterval(()=>{const v=radars.filter(r=>r.type!=="mobile"||Date.now()-r.createdAt<MOBILE_TTL);if(v.length!==radars.length){radars=v;save();evaluate()}},60000);renderRadars();loadOfficial();
window.RLScreen?.bind({mark:tap,wrong:()=>$("wrongWay").click(),gps:startGPS});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
