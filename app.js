const $=id=>document.getElementById(id),STORAGE="radarlight-radars-v2",GREEN_RANGE=500,ORANGE_RANGE=150,MARGIN=5,MOBILE_TTL=24*60*60*1000;
// Filtro de rumbo
// Base oficial (MTOP / OSM) incluida en la app
const DATA_URL="radars-uy.json",LIMITS="radarlight-limits-v1",DEDUP=60;
const MIN_SPEED=8,SAME_WAY=45,LANE=30,LANE_PER_M=0.05,PASSING=40;
let official=[],officialVersion=null,limits=loadLimits(),active=null,current=null,watchId=null,radars=loadRadars(),anchor=null,lastHeading=null,wakeLock=null;
function loadRadars(){try{const a=JSON.parse(localStorage.getItem(STORAGE)||"[]"),n=Date.now(),v=a.filter(r=>r.type!=="mobile"||n-r.createdAt<MOBILE_TTL);localStorage.setItem(STORAGE,JSON.stringify(v));return v}catch{return[]}}
function loadLimits(){try{return JSON.parse(localStorage.getItem(LIMITS)||"{}")}catch{return{}}}
// Radares del usuario + base oficial. Si el usuario marcó uno a menos de 60 m, manda el suyo (tiene sentido y límite).
function allRadars(){const o=official.filter(b=>!radars.some(u=>distance(u,b)<DEDUP)).map(b=>limits[b.id]?{...b,limit:limits[b.id]}:b);return radars.concat(o)}
async function loadOfficial(){try{const r=await fetch(DATA_URL,{cache:"no-cache"}),d=await r.json();official=(d.radars||[]).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));officialVersion=d.version||null}catch{official=[]}renderOfficial();evaluate()}
function renderOfficial(){const n=Object.keys(limits).length;$("official").textContent=official.length?`Base cargada: ${official.length} radares fijos (MTOP ${official.filter(x=>x.src==="mtop").length} · OpenStreetMap ${official.filter(x=>x.src!=="mtop").length}${officialVersion?" · "+officialVersion:""}). Los que no traen límite avisan si están adelante; el rojo se activa cuando les fijás el límite.${n?` Límites fijados por vos: ${n}.`:""}`:"Base oficial no disponible."}
function save(){localStorage.setItem(STORAGE,JSON.stringify(radars));renderRadars()}
function rad(x){return x*Math.PI/180}
function distance(a,b){const R=6371000,dl=rad(b.lat-a.lat),dn=rad(b.lon-a.lon),x=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))}
function bearing(a,b){const p1=rad(a.lat),p2=rad(b.lat),dl=rad(b.lon-a.lon),y=Math.sin(dl)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);return(Math.atan2(y,x)*180/Math.PI+360)%360}
function angleDiff(a,b){return Math.abs(((a-b+540)%360)-180)}
function fmtDist(m){return m<1000?`${Math.round(m)} m`:`${(m/1000).toFixed(1)} km`}
function renderRadars(){$("count").textContent=`(${radars.length})`;if(!radars.length){$("radars").innerHTML='<p class="hint">Todavía no agregaste radares.</p>';return}$("radars").innerHTML="";radars.forEach(r=>{const e=document.createElement("div");e.className="radar";const l=document.createElement("div"),s=document.createElement("strong"),t=document.createElement("small");s.textContent=r.type==="fixed"?"Radar fijo":"Radar móvil";t.textContent=`${r.limit} km/h${r.heading==null?" · SIN SENTIDO, volvé a cargarlo":""} · ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}${r.note?" · "+r.note:""}${r.type==="mobile"?" · vence "+new Date(r.createdAt+MOBILE_TTL).toLocaleString():""}`;l.append(s,t);const b=document.createElement("button");b.className="danger";b.textContent="Eliminar";b.onclick=()=>{radars=radars.filter(x=>x.id!==r.id);save();evaluate()};e.append(l,b);$("radars").append(e)})}
function setState(c,t,d,m){$("hero").className="hero"+(c?" "+c:"");$("status").textContent=t;$("description").textContent=d;$("mode").textContent=m}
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
  if(r.heading==null)return angleDiff(current.heading,toRadar)<=55;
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
  if(!list.length){active=null;$("setLimit").hidden=true;$("limit").textContent="—";$("distance").textContent="—";setState("","EN ESPERA","Sin radares detectados por delante a menos de 500 metros","Luz apagada");return}
  const over=({r})=>r.limit!=null&&current.speedKmh!=null&&current.speedKmh>=r.limit-MARGIN;
  const hit=list.find(over)||list[0],{r,d}=hit;
  active=r;$("setLimit").hidden=!r.src;$("limit").textContent=r.limit!=null?r.limit+" km/h":"Sin dato";const ok=r.src?"Venís bien · "+r.note:"Venís bien";$("distance").textContent=fmtDist(d);
  if(over(hit))setState("red","VELOCIDAD ALTA","Reducí la velocidad de forma segura","ROJO · alerta preventiva");
  else if(d<=ORANGE_RANGE)setState("orange","RADAR PRÓXIMO",ok,"NARANJA · 150 m");
  else setState("green","RADAR ADELANTE",ok,"VERDE · 500 m");
}
// Mantener la pantalla encendida mientras el GPS está activo
async function keepAwake(){try{wakeLock=await navigator.wakeLock?.request("screen")}catch{}}
function releaseAwake(){wakeLock?.release().catch(()=>{});wakeLock=null}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&watchId!==null)keepAwake()});
function startGPS(){if(!navigator.geolocation){$("message").textContent="Este navegador no ofrece geolocalización.";return}if(!isSecureContext){$("message").textContent="El GPS requiere HTTPS.";return}if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null;releaseAwake();anchor=null;lastHeading=null;$("start").textContent="Activar GPS";$("message").textContent="GPS pausado.";return}$("message").textContent="Solicitando permiso de ubicación…";watchId=navigator.geolocation.watchPosition(p=>{const c=p.coords,n={lat:c.latitude,lon:c.longitude},h=updateHeading(c);current={...n,heading:h,speedKmh:c.speed==null?null:Math.max(0,c.speed*3.6),accuracy:c.accuracy};$("message").textContent=`GPS activo · precisión aproximada ${Math.round(c.accuracy)} m${h==null?" · rumbo no disponible":""}`;evaluate()},e=>{$("message").textContent=({1:"Permiso de ubicación denegado. Revisá Ajustes de Safari.",2:"No se pudo determinar la ubicación.",3:"Se agotó el tiempo para obtener GPS."})[e.code]||e.message;if(watchId!==null)navigator.geolocation.clearWatch(watchId);watchId=null;releaseAwake();$("start").textContent="Activar GPS"},{enableHighAccuracy:true,maximumAge:1000,timeout:20000});$("start").textContent="Pausar GPS";keepAwake()}
$("start").onclick=startGPS;$("add").onclick=()=>{if(!current){$("message").textContent="Primero activá el GPS y esperá a obtener tu ubicación.";return}if(current.heading==null){$("message").textContent="Todavía no tengo el rumbo. Avanzá unos metros y volvé a intentar.";return}radars.push({heading:current.heading,id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type:$("type").value,limit:Number($("limitInput").value),note:$("direction").value.trim(),lat:current.lat,lon:current.lon,createdAt:Date.now()});save();$("direction").value="";$("message").textContent="Radar guardado en este dispositivo.";evaluate()};
$("setLimit").onclick=()=>{if(!active||!active.src)return;const v=Number($("limitInput").value);limits[active.id]=v;localStorage.setItem(LIMITS,JSON.stringify(limits));$("message").textContent=`Límite ${v} km/h guardado para este radar oficial.`;renderOfficial();evaluate()};
$("clear").onclick=()=>{if(radars.length&&confirm("¿Eliminar todos los radares guardados en este teléfono?")){radars=[];save();evaluate()}};
// Safari iOS no ofrece un sensor de luz ambiental general para PWA: brillo automático aproximado por horario.
function autoDim(){const h=new Date().getHours();document.body.classList.toggle("dim",h>=20||h<7)}autoDim();setInterval(autoDim,60000);
// Vencer radares móviles aunque la app siga abierta
setInterval(()=>{const v=radars.filter(r=>r.type!=="mobile"||Date.now()-r.createdAt<MOBILE_TTL);if(v.length!==radars.length){radars=v;save();evaluate()}},60000);renderRadars();loadOfficial();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
