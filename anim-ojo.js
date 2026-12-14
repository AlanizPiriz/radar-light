// ---- Animación "estoy encendido": un ojo que se abre, mira para todos lados y se cierra ----
// Cada animación es un módulo independiente que se registra en window.RLAnims con:
//   nombre: texto para el menú de Ajustes
//   duration: duración total en ms
//   draw(ctx, t, w, h, seed): dibuja el cuadro del instante t (ms) en un lienzo de w×h px CSS.
//   seed (0..1) cambia un poco la posición cada vez (evita marcar la pantalla OLED).
// Para probar otra animación: copiar este archivo, cambiar el nombre y la función draw.
(function(){
const R=window.RLAnims=window.RLAnims||{};
const COLOR="62,224,143"; // verde de la app (#3ee08f)
const clamp=x=>x<0?0:x>1?1:x;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
// Hacia dónde mira: [ms, x, y] con x,y entre -1 y 1
const GAZE=[[0,0,0],[900,0,0],[1300,-1,0],[1800,-1,0],[2300,1,0],[2900,1,0],[3200,.6,-.8],[3550,-.6,-.8],[3900,-.65,.6],[4250,.65,.6],[4650,0,0],[6000,0,0]];
function gaze(t){for(let i=1;i<GAZE.length;i++){const[a,ax,ay]=GAZE[i-1],[b,bx,by]=GAZE[i];if(t<=b){const k=ease((t-a)/(b-a));return[ax+(bx-ax)*k,ay+(by-ay)*k]}}return[0,0]}
// Apertura del párpado: 0 cerrado … 1 abierto (con un parpadeo en el medio)
function lid(t){
  if(t<350)return 0;
  if(t<850)return ease((t-350)/500);
  if(t>2400&&t<2620)return 1-Math.sin((t-2400)/220*Math.PI)*.92;
  if(t<4900)return 1;
  if(t<5400)return 1-ease((t-4900)/500);
  return 0;
}
function draw(ctx,t,w,h,seed){
  const ew=Math.min(w*.4,h*.95),eh=ew*.5;
  const cx=w/2+(seed-.5)*w*.14,cy=h/2+((seed*7.3)%1-.5)*h*.12;
  const fade=t<300?t/300:t>5400?Math.max(0,1-(t-5400)/400):1;
  const o=lid(t),[gx,gy]=gaze(t);
  ctx.save();ctx.translate(cx,cy);ctx.globalAlpha=fade;
  ctx.lineCap="round";ctx.lineWidth=Math.max(2,ew*.014);
  ctx.strokeStyle=`rgba(${COLOR},.95)`;ctx.shadowColor=`rgba(${COLOR},.8)`;ctx.shadowBlur=ew*.06;
  if(o<.04){ // cerrado: una línea apenas curvada
    ctx.beginPath();ctx.moveTo(-ew/2,0);ctx.quadraticCurveTo(0,eh*.22,ew/2,0);ctx.stroke();ctx.restore();return}
  const shape=()=>{ctx.beginPath();ctx.moveTo(-ew/2,0);ctx.quadraticCurveTo(0,-eh*1.05*o,ew/2,0);ctx.quadraticCurveTo(0,eh*.95*o,-ew/2,0);ctx.closePath()};
  // interior
  ctx.save();shape();ctx.clip();
  ctx.shadowBlur=0;ctx.fillStyle="#03130b";ctx.fillRect(-ew/2,-eh,ew,eh*2);
  const ir=eh*.4,ix=gx*ew*.26,iy=gy*eh*.17,sq=1-.22*Math.abs(gx);
  ctx.translate(ix,iy);ctx.scale(sq,1);
  const g=ctx.createRadialGradient(0,0,ir*.2,0,0,ir);
  g.addColorStop(0,`rgba(${COLOR},.25)`);g.addColorStop(.45,`rgba(${COLOR},1)`);g.addColorStop(.8,`rgba(${COLOR},.75)`);g.addColorStop(1,`rgba(${COLOR},.15)`);
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,ir,0,7);ctx.fill();
  const pr=ir*(.4+.05*Math.sin(t/400));
  ctx.fillStyle="#000";ctx.beginPath();ctx.arc(0,0,pr,0,7);ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.85)";ctx.beginPath();ctx.arc(-ir*.32,-ir*.36,ir*.13,0,7);ctx.fill();
  ctx.restore();
  // borde con brillo
  shape();ctx.stroke();
  ctx.restore();
}
R.ojo={nombre:"Un ojo · verde",duration:5800,draw};
})();
