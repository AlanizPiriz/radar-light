// ---- Animación "estoy encendido" (opción B elegida por Alan): dos ojos tipo pastilla, blanco cálido ----
// Se abren, miran para todos lados, parpadean y se cierran. Mismo formato que anim-ojo.js (ver ahí).
(function(){
const R=window.RLAnims=window.RLAnims||{};
const COLOR="255,240,215";
const clamp=x=>x<0?0:x>1?1:x,ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const GAZE=[[0,0,0],[900,0,0],[1300,-1,0],[1800,-1,0],[2300,1,0],[2900,1,0],[3200,.6,-.8],[3550,-.6,-.8],[3900,-.65,.6],[4250,.65,.6],[4650,0,0],[6000,0,0]];
function gaze(t){for(let i=1;i<GAZE.length;i++){const[a,ax,ay]=GAZE[i-1],[b,bx,by]=GAZE[i];if(t<=b){const k=ease((t-a)/(b-a));return[ax+(bx-ax)*k,ay+(by-ay)*k]}}return[0,0]}
function lid(t){if(t<350)return 0;if(t<850)return ease((t-350)/500);if(t>2400&&t<2620)return 1-Math.sin((t-2400)/220*Math.PI)*.95;if(t<4900)return 1;if(t<5400)return 1-ease((t-4900)/500);return 0}
function draw(ctx,t,w,h,seed){
  const ew=Math.min(w*.085,h*.25),eh=ew*1.9,o=lid(t),[gx,gy]=gaze(t),sp=w*.17;
  const cx=w/2+(seed-.5)*w*.12,cy=h/2+((seed*7.3)%1-.5)*h*.12; // cambia un poco de lugar cada vez (cuida la pantalla OLED)
  ctx.save();ctx.globalAlpha=t<300?t/300:t>5400?Math.max(0,1-(t-5400)/400):1;
  ctx.shadowColor=`rgba(${COLOR},.85)`;ctx.shadowBlur=ew*.5;ctx.fillStyle=`rgb(${COLOR})`;
  for(const s of[-1,1]){
    const near=s===Math.sign(gx)?1+.12*Math.abs(gx):1-.1*Math.abs(gx); // el ojo del lado al que mira se ve más grande
    const hh=Math.max(eh*o*near,ew*.18),ww=ew*near,x=cx+s*sp+gx*w*.06,y=cy+gy*h*.1,r=Math.min(ww,hh)/2;
    ctx.beginPath();ctx.roundRect(x-ww/2,y-hh/2,ww,hh,r);ctx.fill();
  }
  ctx.restore();
}
R.ojos={nombre:"Dos ojos · blanco",duration:5800,draw};
})();
