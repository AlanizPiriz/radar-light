// ---- Pantalla completa (versión con pantalla) ----
// Al girar el teléfono a horizontal: pantalla negra. Solo se enciende cuando hay un radar adelante.
// Mientras tanto, cada tanto pasa una animación (anim-*.js) para saber que está prendida.
// La app le pasa los datos con RLScreen.update({...}); este módulo no sabe nada del GPS ni de los radares,
// así el mismo diseño se puede llevar a la app Android/iPhone o a un dispositivo con pantalla.
(function(){
const $=id=>document.getElementById(id),KEY="radarlight-settings-v1";
const S=Object.assign({screen:true,every:20,anim:"ojos"},(()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return{}}})());
if(!S.v091){if(S.anim==="ojo")S.anim="ojos";S.v091=1;try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}} // 0.9.1: nueva animación por defecto
const mq=matchMedia("(orientation: landscape) and (max-height: 540px)");
const el=$("scr"),cv=$("scrAnim"),ctx=cv.getContext("2d");
let data={state:""},gps=false,light=false,acc=null,shown=false,anim=null,raf=0,idleTimer=null,demo=null,cw=0,ch=0;
function saveS(){localStorage.setItem(KEY,JSON.stringify(S))}
function visible(){return !!demo||(S.screen&&mq.matches)}
function cur(){return demo?demo.data:data}
function refresh(){
  const v=visible();
  if(v!==shown){shown=v;el.hidden=!v;document.body.classList.toggle("scr-mode",v);stopAnim();if(!v&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}
  render();
}
function fmt(m){return m<1000?[Math.round(m/10)*10||Math.round(m),"m"]:[(m/1000).toFixed(1),"km"]}
function clock(){const d=new Date();return d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")}
function render(){
  if(!shown)return;
  const d=cur(),on=!!d.state;
  el.className="scr"+(on?" on "+d.state:"");
  if(on){
    stopAnim();
    const [v,u]=fmt(d.dist||0);$("scrDist").textContent=v;$("scrDistU").textContent=u;
    const mob=d.type==="mobile";$("scrIcon").className="scr-icon"+(mob?" mobile":"");
    $("scrKind").textContent=d.state==="red"?"¡Reducí la velocidad!":mob?"Móvil / control":"Radar fijo";
    $("scrSignVal").textContent=d.limit??"?";$("scrSign").classList.toggle("unknown",d.limit==null);
    $("scrSpeed").textContent=d.speed==null?"—":Math.round(d.speed);
    $("scrWrong").hidden=!d.noSense||!!demo;
  }else{
    $("scrWrong").hidden=true;
    if(!anim&&!idleTimer)scheduleAnim(demo?700:1500);
  }
  $("scrTime").textContent=clock();
  $("scrBt").classList.toggle("on",light||!!demo);
  const bars=demo?4:acc==null?0:acc<10?4:acc<25?3:acc<60?2:1;
  $("scrGpsBars").dataset.n=bars;
  $("scrIdle").hidden=on||gps||!!demo;
  $("scrClose").hidden=!demo;
}
// ---- Animación de espera ----
function size(){const r=Math.min(devicePixelRatio||1,2);cw=innerWidth;ch=innerHeight;cv.width=cw*r;cv.height=ch*r;ctx.setTransform(r,0,0,r,0,0)}
function scheduleAnim(ms){clearTimeout(idleTimer);idleTimer=setTimeout(()=>{idleTimer=null;playAnim()},ms??S.every*1000)}
function playAnim(){
  if(!shown||cur().state)return;
  if(document.hidden){scheduleAnim();return}
  const a=window.RLAnims?.[S.anim]||window.RLAnims?.ojos;if(!a)return;
  size();anim={a,t0:performance.now(),seed:Math.random()};raf=requestAnimationFrame(frame);
}
function frame(now){
  if(!anim)return;const t=now-anim.t0;ctx.clearRect(0,0,cw,ch);
  if(t>=anim.a.duration){stopAnim();if(shown&&!cur().state)scheduleAnim(demo?1500:undefined);return}
  anim.a.draw(ctx,t,cw,ch,anim.seed);raf=requestAnimationFrame(frame);
}
function stopAnim(){cancelAnimationFrame(raf);anim=null;clearTimeout(idleTimer);idleTimer=null;ctx.clearRect(0,0,cv.width,cv.height)}
// ---- Simulación (para probar sin manejar) ----
function mk(state,dist,speed){return{state,dist,speed,limit:75,type:"fixed"}}
const DEMOS={
  todo:{len:31,at:s=>s<7?{state:""}:s<15?mk("green",480-(s-7)/8*330,64):s<19?mk("orange",150-(s-15)/4*100,67):s<23?mk("red",Math.max(0,50-(s-19)/4*50),79):{state:""}},
  ojo:{len:7,at:()=>({state:""})},
};
function startDemo(kind){
  stopDemo(true);const D=DEMOS[kind]||DEMOS.todo,t0=performance.now();
  demo={data:{state:""}};refresh();playAnim();
  demo.timer=setInterval(()=>{const s=(performance.now()-t0)/1000;if(s>=D.len){stopDemo();return}const nd=D.at(s);const was=demo.data.state;demo.data=nd;if(nd.state||was!==nd.state)render()},150);
}
function stopDemo(quiet){if(!demo)return;clearInterval(demo.timer);demo=null;stopAnim();refresh()}
// ---- Eventos ----
mq.addEventListener?.("change",refresh);
addEventListener("resize",()=>{if(anim)size()});
setInterval(()=>{if(shown)$("scrTime").textContent=clock()},15000);
// Android: el primer toque en la pantalla la pone a pantalla completa (sin barras del navegador)
el.addEventListener("pointerdown",()=>{if(!demo&&mq.matches&&!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen({navigationUI:"hide"}).catch(()=>{})});
$("scrClose").onclick=()=>stopDemo();
// ---- Ajustes ----
function settingsUI(){
  const on=$("setScreen"),ev=$("setEvery"),an=$("setAnim");if(!on)return;
  on.checked=S.screen;ev.value=String(S.every);
  an.innerHTML="";for(const[k,a]of Object.entries(window.RLAnims||{})){const o=document.createElement("option");o.value=k;o.textContent=a.nombre||k;an.append(o)}an.value=S.anim;
  on.onchange=()=>{S.screen=on.checked;saveS();refresh()};
  ev.onchange=()=>{S.every=Number(ev.value);saveS();if(shown&&!anim)scheduleAnim()};
  an.onchange=()=>{S.anim=an.value;saveS()};
  $("demoAnim").onclick=()=>startDemo("ojo");
  $("demoAll").onclick=()=>startDemo("todo");
}
window.RLScreen={
  update(d){data=d||{state:""};render()},
  setGps(v,accuracy){gps=!!v;acc=v?accuracy??acc:null;render()},
  setLight(v){light=!!v;render()},
  bind(h){
    $("scrMark").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();if(!demo)h.mark?.()});
    $("scrMark").addEventListener("contextmenu",e=>e.preventDefault());
    $("scrWrong").onclick=()=>h.wrong?.();
    $("scrGps").onclick=()=>h.gps?.();
  },
  demo:startDemo,
};
settingsUI();refresh();
})();
