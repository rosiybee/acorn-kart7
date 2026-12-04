const $=id=>document.getElementById(id);
const cv=$('cv'),ctx=cv.getContext('2d');
let D=1,W=0,H=0;
function resize(){D=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*D;cv.height=H*D}
addEventListener('resize',resize);resize();

/* ---------- 트랙 ---------- */
const LAPS=PHYS.LAPS,HW=PHYS.HW,TL=.72;
let CP;
const WB={x:-700,y:-1170,w:2440,h:1330};
let bakeG=null,T=[],N=1,SP=1,TRK,TH,BP,BT,BA,BN,RA,RB,bake,decor=[];
const tan=i=>{const a=T[(i+1)%N],b=T[(i-1+N)%N],x=a[0]-b[0],y=a[1]-b[1],l=Math.hypot(x,y);return[x/l,y/l]};
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let R;
const ell=(g,x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()};

const OL='#6a4a58';let LW=2.2;
const B=(x,y,rx,ry,c,sh)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fillStyle=sh;ctx.fill();ctx.lineWidth=LW;ctx.strokeStyle=OL;ctx.lineJoin='round';ctx.stroke();
 ctx.beginPath();ctx.ellipse(x-rx*.1,y-ry*.12,rx*.86,ry*.84,0,0,7);ctx.fillStyle=c;ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.5)';ctx.beginPath();ctx.ellipse(x-rx*.35,y-ry*.45,rx*.22,ry*.14,-.5,0,7);ctx.fill()};
const RR=(x,y,w,h,r,c)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=LW;ctx.strokeStyle=OL;ctx.lineJoin='round';ctx.stroke()};
const DOT=(x,y,rx,ry,c)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fillStyle=c;ctx.fill()};

/* ---------- 바닥(잔디/길/개울/돌다리) ---------- */
/* ---------- 맵 만들기 (TRACKS는 maps.js) ---------- */
function gadgets(g,th){   // v6: 맵별 장치를 바닥 그림에 함께 구움 (패드/잼 웅덩이/눈더미)
 const aur=!!(th.night||th.sled);
 for(const z of TRK.zones){g.save();g.translate(z.x,z.y);const hs=i=>Math.abs(Math.sin(i*127.1+z.x*.37+z.y*.11))%1;
  if(z.type==='jam'){for(let i=0;i<9;i++){const an=i/9*6.283,rr=z.r*(.55+.3*hs(i)),w=z.r*(.42+.2*hs(i+9));g.fillStyle='#c93a62';g.beginPath();g.ellipse(Math.cos(an)*rr*.7,Math.sin(an)*rr*.7,w+4,w*.8+4,an,0,7);g.fill()}
   for(let i=0;i<9;i++){const an=i/9*6.283,rr=z.r*(.55+.3*hs(i)),w=z.r*(.42+.2*hs(i+9));g.fillStyle='#ee5b82';g.beginPath();g.ellipse(Math.cos(an)*rr*.7,Math.sin(an)*rr*.7,w,w*.8,an,0,7);g.fill()}
   g.fillStyle='#ff9bb4';g.beginPath();g.ellipse(-z.r*.25,-z.r*.25,z.r*.3,z.r*.16,-.5,0,7);g.fill();
   g.fillStyle='#ffe3ea';for(let i=0;i<7;i++){g.beginPath();g.arc((hs(i+20)-.5)*z.r*1.2,(hs(i+30)-.5)*z.r*1.0,2.4+hs(i)*2,0,7);g.fill()}}
  else{for(let i=0;i<8;i++){const an=i/8*6.283,rr=z.r*(.45+.35*hs(i)),w=z.r*(.34+.22*hs(i+9));g.fillStyle='#b9cff0';g.beginPath();g.ellipse(Math.cos(an)*rr*.7,Math.sin(an)*rr*.7+5,w+3,w*.7+3,an,0,7);g.fill()}
   for(let i=0;i<8;i++){const an=i/8*6.283,rr=z.r*(.45+.35*hs(i)),w=z.r*(.34+.22*hs(i+9));g.fillStyle='#f6fbff';g.beginPath();g.ellipse(Math.cos(an)*rr*.7,Math.sin(an)*rr*.7,w,w*.7,an,0,7);g.fill()}
   g.fillStyle='#fff';for(let i=0;i<8;i++){g.beginPath();g.arc((hs(i+40)-.5)*z.r*1.3,(hs(i+50)-.5)*z.r*1.0,2+hs(i)*2.5,0,7);g.fill()}}
  g.restore()}
 for(const p of TRK.pads){g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(p.ty,p.tx));g.lineJoin='round';
  g.beginPath();g.roundRect(-76,-82,152,164,14);g.fillStyle=aur?'#5fd8d0':'#ffd04d';g.fill();g.lineWidth=4;g.strokeStyle=OL;g.stroke();
  g.beginPath();g.roundRect(-66,-72,132,144,10);g.fillStyle=aur?'#a77cf0':'#ff9d3a';g.fill();
  for(let i=-1;i<=1;i++){const x=i*38;g.beginPath();g.moveTo(x-16,-40);g.lineTo(x+14,0);g.lineTo(x-16,40);g.lineTo(x-6,40);g.lineTo(x+24,0);g.lineTo(x-6,-40);g.closePath();g.fillStyle=aur?'#e9fff9':'#fff6c8';g.fill()}
  g.restore()}
}
function buildTrack(def){
 CURDEF=def;CP=def.cp;TRK=makeTrack(def);T=TRK.T;N=TRK.N;TH=def.th;const th=TH,rl=def.rl||340;
 let per=0;for(let i=0;i<N;i++)per+=Math.hypot(T[(i+1)%N][0]-T[i][0],T[(i+1)%N][1]-T[i][1]);SP=per/N;
 let BI=0,bd=1e9;T.forEach((p,i)=>{const bq=def.bridge||T[0],d=Math.hypot(p[0]-bq[0],p[1]-bq[1]);if(d<bd){bd=d;BI=i}});
 BP=T[BI];BT=tan(BI);BA=Math.atan2(BT[1],BT[0]);BN=[-BT[1],BT[0]];
 RA=[BP[0]-BN[0]*rl,BP[1]-BN[1]*rl];RB=[BP[0]+BN[0]*rl,BP[1]+BN[1]*rl];
 R=rng(def.seed);
bake=(()=>{const c=document.createElement('canvas');c.width=WB.w;c.height=WB.h;const g=c.getContext('2d');g.translate(-WB.x,-WB.y);
 g.fillStyle=th.grass;g.fillRect(WB.x,WB.y,WB.w,WB.h);
 const gc=th.blot;
 for(let i=0;i<240;i++){g.fillStyle=gc[i%4];ell(g,WB.x+R()*WB.w,WB.y+R()*WB.h,40+R()*90,25+R()*55)}
 g.strokeStyle=th.tuft;g.lineWidth=2.5;g.lineCap='round';
 for(let i=0;i<700;i++){const x=WB.x+R()*WB.w,y=WB.y+R()*WB.h;g.beginPath();g.moveTo(x-5,y);g.lineTo(x-2,y-8);g.moveTo(x,y);g.lineTo(x,y-10);g.moveTo(x+5,y);g.lineTo(x+2,y-8);g.stroke()}
 const fc=th.flowers;
 for(let i=0;i<260;i++){const x=WB.x+R()*WB.w,y=WB.y+R()*WB.h;if(th.night){g.fillStyle=fc[i%4];g.beginPath();for(let q=0;q<8;q++){const r=q%2?1.6:5,an=q*.7854;q?g.lineTo(x+Math.cos(an)*r,y+Math.sin(an)*r):g.moveTo(x+Math.cos(an)*r,y+Math.sin(an)*r)}g.closePath();g.fill();continue}g.fillStyle=fc[i%4];g.strokeStyle='#8a6a70';g.lineWidth=1.5;g.beginPath();g.arc(x,y,5,0,7);g.fill();g.stroke();g.fillStyle='#ffcf5a';g.beginPath();g.arc(x,y,1.8,0,7);g.fill()}
 if(th.extra==='rows'){g.lineCap='round';for(let n=0;n<46;n++){const cx=WB.x+R()*WB.w,cy=WB.y+R()*WB.h,L=120+R()*160;g.lineWidth=10;g.strokeStyle='#b8d466';
   for(let q=-3;q<=3;q++){g.beginPath();g.moveTo(cx-L/2,cy+q*20);g.lineTo(cx+L/2,cy+q*20);g.stroke()}
   for(let q=-3;q<=3;q++)for(let u=-L/2+10;u<L/2;u+=26){g.fillStyle='#ff6b86';g.beginPath();g.arc(cx+u,cy+q*20-2,3.2,0,7);g.fill()}}}
 else if(th.extra==='glow'){for(let n=0;n<140;n++){const x=WB.x+R()*WB.w,y=WB.y+R()*WB.h,gr=g.createRadialGradient(x,y,0,x,y,22);gr.addColorStop(0,'rgba(255,244,168,.85)');gr.addColorStop(1,'rgba(255,244,168,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,22,0,7);g.fill()}}
 if(th.night)nightSky(g);
 if(!def.noBridge){for(const[w,col]of[[134,th.water[0]],[118,th.water[1]],[92,th.water[2]]]){g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(...RA);g.lineTo(...RB);g.stroke()}
 g.strokeStyle='#ffffffcc';g.lineWidth=3;for(let i=0;i<9;i++){const u=.1+i*.1,x=RA[0]+(RB[0]-RA[0])*u,y=RA[1]+(RB[1]-RA[1])*u;g.beginPath();g.arc(x+(i%2?18:-18),y,10,0,3.14);g.stroke()}}
 g.lineCap='butt';g.lineJoin='round';
 const path=()=>{g.beginPath();T.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath()};
 path();g.lineWidth=HW*2+26;g.strokeStyle=th.road.border;g.stroke();
 path();g.lineWidth=HW*2+16;g.strokeStyle='#fff';g.stroke();
 g.setLineDash([26,26]);g.strokeStyle=th.road.curb;g.stroke();g.setLineDash([]);
 path();g.lineWidth=HW*2;g.strokeStyle=th.road.edge;g.stroke();
 path();g.lineWidth=HW*2-16;g.strokeStyle=th.road.main;g.stroke();
 path();g.lineWidth=5;g.setLineDash([22,28]);g.strokeStyle=th.road.dash;g.stroke();g.setLineDash([]);
 gadgets(g,th);
 // 돌다리
 if(!def.noBridge){g.save();g.translate(BP[0],BP[1]);g.rotate(BA);g.lineJoin='round';
 g.lineWidth=4;g.strokeStyle=OL;g.fillStyle='#d9d0e2';g.beginPath();g.roundRect(-84,-HW-12,168,HW*2+24,8);g.fill();g.stroke();
 g.strokeStyle='#b3a7be';g.lineWidth=2;for(let x=-63;x<84;x+=21){g.beginPath();g.moveTo(x,-HW-10);g.lineTo(x,HW+10);g.stroke()}
 for(const y of[-HW-14,HW+4]){g.fillStyle='#cdc3d8';g.strokeStyle=OL;g.lineWidth=3.5;g.beginPath();g.roundRect(-92,y,184,11,5);g.fill();g.stroke()}
 for(const x of[-92,92])for(const y of[-HW-9,HW+9]){g.fillStyle='#b8adc4';g.beginPath();g.arc(x,y,9,0,7);g.fill();g.stroke()}
 g.restore()}
 // 출발선
 const t0=tan(0);g.save();g.translate(T[0][0],T[0][1]);g.rotate(Math.atan2(t0[1],t0[0]));
 for(let y=-HW,r=0;y<HW;y+=12,r++)for(let q=0;q<2;q++){g.fillStyle=(r+q)%2?'#6a4a58':'#fff';g.fillRect(-12+q*12,y,12,12)}
 g.restore();
 bakeG=g;return c})();

/* ---------- 마을 소품 ---------- */
decor=[];
const dTrack=(x,y)=>{let m=1e9;for(let i=0;i<N;i+=2)m=Math.min(m,Math.hypot(x-T[i][0],y-T[i][1]));return m};
const dRiver=(x,y)=>{if(def.noBridge)return 1e9;const vx=RB[0]-RA[0],vy=RB[1]-RA[1];let t=((x-RA[0])*vx+(y-RA[1])*vy)/(vx*vx+vy*vy);t=Math.max(0,Math.min(1,t));return Math.hypot(x-RA[0]-vx*t,y-RA[1]-vy*t)};
def.s.forEach(([x,y])=>{if(dTrack(x,y)>HW+90)decor.push({x,y,k:'s'})});
if(def.deco)specials(def);
def.h.forEach(([x,y,c])=>{if(dTrack(x,y)>HW+90)decor.push({x,y,k:'h',c})});
const gap=th.dgap||HW+75,cap=th.maxDecor||175;
// 나무 윗부분이 화면상 위쪽(북쪽) 길을 가리지 않는지: 나무 기준 위쪽 230px 안에 도로(+얼음길)가 있으면 제외
const hides=(x,y)=>{for(let i=0;i<N;i+=2){const dx=Math.abs(T[i][0]-x),dy=y-T[i][1];if(dx<70+HW*.5&&dy>-HW&&dy<235+HW)return true}return false};
if(th.layout==='v2'){/* 처음 만든 도토리 숲의 소품 배치 그대로 */
 for(let i=0;i<600&&decor.length<175;i++){const x=WB.x+50+R()*(WB.w-100),y=WB.y+60+R()*(WB.h-110);
  if(dTrack(x,y)<HW+75||dRiver(x,y)<115)continue;const mu=decor.length%4===0;
  if(decor.some(d=>Math.hypot(d.x-x,d.y-y)<(d.k==='s'||d.k==='h'?160:mu?50:62)))continue;
  decor.push({x,y,k:mu?'m':'t',c:Math.floor(R()*4),s:.85+R()*.4})}}
else for(let i=0;i<900&&decor.length<cap;i++){const x=WB.x+50+R()*(WB.w-100),y=WB.y+60+R()*(WB.h-110);
 if(dTrack(x,y)<gap||dRiver(x,y)<115||(th.night&&hides(x,y)))continue;const rr=R(),kd=rr<th.mix[0]?'t':rr<th.mix[0]+th.mix[1]?'b':'m';
 if(decor.some(d=>Math.hypot(d.x-x,d.y-y)<(d.k==='big'?330:d.k==='s'||d.k==='h'||d.sp?(d.sp?100:160):kd==='t'?62:50)))continue;
 decor.push({x,y,k:kd,c:Math.floor(R()*4),s:.85+R()*.4})}
if(th.night){const ap=decor.filter(d=>d.k==='ap'&&d.w==='tun');ap.forEach(d=>{const nx=ap.filter(e=>e!==d&&Math.abs(e.y-d.y)<60&&e.x>d.x+10).sort((p,q)=>p.x-q.x)[0];if(nx)d.link=[nx.x-d.x,nx.y-d.y]})}
if(th.night)nightGlow();
}
/* ---------- 달빛 얼음호수 (밤 / 얼음길 / 크리스마스 장식) ---------- */
let CURDEF=null,NOW=0;
const lamp=(g,x,y,r,a,rgb)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+(rgb||'255,214,120')+','+a+')');gr.addColorStop(1,'rgba('+(rgb||'255,214,120')+',0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
function nightSky(g){const d=CURDEF;
 g.fillStyle='rgba(52,66,150,.26)';g.fillRect(WB.x,WB.y,WB.w,WB.h);
 for(let i=0;i<90;i++){const x=WB.x+R()*WB.w,y=WB.y+150+R()*(WB.h-200);g.fillStyle='rgba(255,255,255,'+(.28+R()*.25)+')';ell(g,x,y,26+R()*50,12+R()*22)}
 if(d.deco&&d.deco.big){const[bx,by]=d.deco.big,LK=d.deco.lake||[300,150];g.save();g.beginPath();g.ellipse(bx,by+30,LK[0]+30,LK[1]+25,0,0,7);g.fillStyle='#f4f8ff';g.fill();g.lineWidth=4;g.strokeStyle=OL;g.stroke();
  g.beginPath();g.ellipse(bx,by+30,LK[0],LK[1],0,0,7);const lg=g.createLinearGradient(bx,by-120,bx,by+180);lg.addColorStop(0,'#86c8f2');lg.addColorStop(1,'#b6e6fb');g.fillStyle=lg;g.fill();
  g.strokeStyle='rgba(255,255,255,.45)';g.lineWidth=2.5;g.lineCap='round';for(let i=0;i<14;i++){const x=bx-220+R()*440,y=by-60+R()*180;g.beginPath();g.moveTo(x,y);g.lineTo(x+30+R()*40,y+(R()-.5)*10);g.stroke()}g.restore()}
 const sg=g.createLinearGradient(0,WB.y,0,WB.y+200);sg.addColorStop(0,'#2a3a86');sg.addColorStop(.5,'rgba(48,64,146,.8)');sg.addColorStop(1,'rgba(58,74,160,0)');g.fillStyle=sg;g.fillRect(WB.x,WB.y,WB.w,200);
 const bg2=g.createLinearGradient(0,WB.y+WB.h-110,0,WB.y+WB.h);bg2.addColorStop(0,'rgba(42,58,134,0)');bg2.addColorStop(1,'rgba(42,58,134,.9)');g.fillStyle=bg2;g.fillRect(WB.x,WB.y+WB.h-110,WB.w,110);
 for(const[x0,x1]of[[WB.x,WB.x+130],[WB.x+WB.w-130,WB.x+WB.w]]){const vg=g.createLinearGradient(x0,0,x1,0);vg.addColorStop(x0===WB.x?0:1,'rgba(42,58,134,.4)');vg.addColorStop(x0===WB.x?1:0,'rgba(42,58,134,0)');g.fillStyle=vg;g.fillRect(x0,WB.y,130,WB.h)}
 for(let i=0;i<150;i++){const x=WB.x+R()*WB.w,y=WB.y+R()*R()*175,r=.8+R()*1.5;g.fillStyle='rgba(255,246,214,'+(.35+R()*.65)+')';g.beginPath();g.arc(x,y,r,0,7);g.fill();
  if(i%9===0){g.strokeStyle='rgba(255,246,214,.7)';g.lineWidth=1.2;g.beginPath();g.moveTo(x-5,y);g.lineTo(x+5,y);g.moveTo(x,y-5);g.lineTo(x,y+5);g.stroke()}}
 const mx=WB.x+WB.w*.04+40,my=WB.y+64;lamp(g,mx,my,130,.35,'255,240,190');g.fillStyle='#fff6d6';g.beginPath();g.arc(mx,my,30,0,7);g.fill();g.fillStyle='#2f3f90';g.beginPath();g.arc(mx+13,my-7,26,0,7);g.fill();
}
function specials(def){const d=def.deco,sp=o=>{o.sp=1;decor.push(o)};
 if(d.big)sp({x:d.big[0],y:d.big[1],k:'big',s:1.8});
 (d.gifts||[]).forEach(([x,y,c])=>sp({x,y,k:'gift',c,s:1.5}));
 if(d.rudolph)sp({x:d.rudolph[0],y:d.rudolph[1],k:'rud',s:1.5});
 if(d.giftsled)sp({x:d.giftsled[0],y:d.giftsled[1],k:'gsled',s:1.4});
 const post=(i,w)=>{const t=tan(i),n=[-t[1],t[0]],o=HW+20,P=T[i],a=[P[0]+n[0]*o,P[1]+n[1]*o],b=[P[0]-n[0]*o,P[1]-n[1]*o],far=a[1]<b[1]?a:b,near=far===a?b:a;
  sp({x:far[0],y:far[1],k:'ap',w,mate:[near[0]-far[0],near[1]-far[1]],i,tx:t[0],ty:t[1]});sp({x:near[0],y:near[1],k:'ap',w,i})};
 if(d.arch)post(0,'arch');
 if(d.tunnel){const[xa,xb,st]=d.tunnel,y0=T[0][1];for(let x=xa;x<=xb;x+=st){let bi=0,bd=1e9;T.forEach((p,i)=>{const q=Math.hypot(p[0]-x,p[1]-y0);if(q<bd){bd=q;bi=i}});post(bi,'tun')}}
}
function nightGlow(){const g=bakeG;if(!g)return;g.save();g.globalCompositeOperation='lighter';
 decor.forEach(d=>{if(d.k==='t')lamp(g,d.x,d.y-10,76,.2);else if(d.k==='big'){lamp(g,d.x,d.y,330,.28);g.save();g.translate(d.x,d.y+40);g.scale(1,.5);lamp(g,0,0,260,.3,'255,200,110');g.restore();
   for(let i=0;i<9;i++){g.fillStyle='rgba(255,214,120,'+(.18-i*.012)+')';g.fillRect(d.x-8+(i-4)*16,d.y+34+i*9,10,50)}}
  else if(d.k==='ap')lamp(g,d.x,d.y,92,.32);else if(d.k==='gift')lamp(g,d.x,d.y,60,.25);else if(d.k==='rud'){lamp(g,d.x+60,d.y-40,70,.3,'255,70,70');lamp(g,d.x,d.y,110,.2)}else if(d.k==='gsled')lamp(g,d.x,d.y,100,.22)});
 // 코스 가장자리 금빛 가로등 불빛(얼음 구간과 직선)
 for(let i=0;i<N;i+=14){const t=tan(i),n=[-t[1],t[0]];for(const sd of[-1,1])lamp(g,T[i][0]+n[0]*sd*(HW+22),T[i][1]+n[1]*sd*(HW+22),46,.16)}
 g.restore()}
const BULB=['#ffd36e','#ffffff','#ff9d6e','#8fd6ff'];
function xmasTree(d,flip){const tw=i=>.55+.45*Math.sin(NOW/260+i*1.7+d.x*.01),c=TH.trees[0];
 ctx.save();if(flip){ctx.scale(1,-.55);ctx.globalAlpha=.22}
 RR(-6,-14,12,16,4,'#d9a98a');
 // 숲 나무처럼 동글동글한 3단 + 눈 모자
 B(0,-26,46,25,c[0],c[1]);B(0,-43,32,10,'#ffffff','#dbe6ff');
 B(0,-56,35,22,'#a6e8d2',c[1]);B(0,-71,24,9,'#ffffff','#dbe6ff');
 B(0,-83,24,18,c[0],c[1]);B(0,-95,15,8,'#ffffff','#dbe6ff');
 [[-36,-24],[34,-26],[-20,-52],[24,-54],[-12,-78],[13,-80],[0,-44],[-4,-70],[-26,-36],[27,-40]].forEach(([x,y],i)=>{const a=tw(i);DOT(x,y,8,8,'rgba(255,222,120,'+(.28*a)+')');DOT(x,y,3,3,BULB[i%4])});
 [[-17,-28],[18,-31],[-8,-58],[10,-62],[2,-84]].forEach(([x,y],i)=>{const r=i%2?'#ff7b93':'#ff9bb5';DOT(x,y,5,5,'#c94a6a');DOT(x,y,4.2,4.2,r);DOT(x-1.4,y-1.6,1.4,1.4,'#fff')});
 const a=tw(9);DOT(0,-112,18,18,'rgba(255,214,90,'+(.3*a)+')');ctx.beginPath();for(let i=0;i<10;i++){const r=i%2?4.5:10.5,an=-1.5708+i*.6283,x=Math.cos(an)*r,y=-112+Math.sin(an)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fillStyle='#ffe066';ctx.fill();ctx.lineWidth=LW;ctx.strokeStyle=OL;ctx.lineJoin='round';ctx.stroke();DOT(-2,-114,2,2,'#fff');
 ctx.restore()}
function drawArch(d,sx,sy,Z){const arch=d.w==='arch',H=(arch?118:96)*Z,pw=(arch?11:7)*Z,tw=i=>.5+.5*Math.sin(NOW/230+i*1.3+d.x*.02);
 ctx.setTransform(D,0,0,D,0,0);ctx.lineCap='round';ctx.lineJoin='round';
 const top=[sx,sy-H],line=(a,b,w,c)=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()};
 ctx.fillStyle='rgba(20,30,80,.25)';ctx.beginPath();ctx.ellipse(sx,sy,14*Z,6*Z,0,0,7);ctx.fill();
 line([sx,sy],top,pw+4,OL);line([sx,sy],top,pw,'#fff3e0');ctx.setLineDash([7*Z,7*Z]);line([sx,sy],top,pw,'#ff8fa8');ctx.setLineDash([]);
 for(let i=0;i<9;i++){const u=i/8,x=sx+Math.sin(u*9)*pw*.9,y=sy-H*u,a=tw(i);ctx.fillStyle='rgba(255,222,120,'+(.3*a)+')';ctx.beginPath();ctx.arc(x,y,6*Z,0,7);ctx.fill();ctx.fillStyle=BULB[i%4];ctx.beginPath();ctx.arc(x,y,2.6*Z,0,7);ctx.fill()}
 if(d.mate){const e=[sx+d.mate[0]*Z,sy+d.mate[1]*Z*TL-H],bow=(arch?44:30)*Z,mid=[(top[0]+e[0])/2+(d.tx||1)*bow,(top[1]+e[1])/2-(arch?16:11)*Z+(d.ty||0)*bow*TL],bz=u=>{const a=1-u;return[a*a*top[0]+2*a*u*mid[0]+u*u*e[0],a*a*top[1]+2*a*u*mid[1]+u*u*e[1]]};
  ctx.beginPath();ctx.moveTo(top[0],top[1]);ctx.quadraticCurveTo(mid[0],mid[1],e[0],e[1]);ctx.lineWidth=pw+4;ctx.strokeStyle=OL;ctx.stroke();ctx.lineWidth=pw;ctx.strokeStyle='#fff3e0';ctx.stroke();ctx.setLineDash([7*Z,7*Z]);ctx.strokeStyle='#ff8fa8';ctx.stroke();ctx.setLineDash([]);
  const nb=arch?18:12;for(let i=0;i<=nb;i++){const p=bz(i/nb),a=tw(i+3);ctx.fillStyle='rgba(255,222,120,'+(.3*a)+')';ctx.beginPath();ctx.arc(p[0],p[1]+pw*.3,6*Z,0,7);ctx.fill();ctx.fillStyle=BULB[i%4];ctx.beginPath();ctx.arc(p[0],p[1]+pw*.3,2.6*Z,0,7);ctx.fill()}
  if(arch){const c=bz(.5),a=tw(5);ctx.fillStyle='rgba(255,214,90,'+(.35*a)+')';ctx.beginPath();ctx.arc(c[0],c[1]-8*Z,18*Z,0,7);ctx.fill();ctx.beginPath();for(let i=0;i<10;i++){const r=(i%2?5:12)*Z,an=-1.5708+i*.6283;i?ctx.lineTo(c[0]+Math.cos(an)*r,c[1]-10*Z+Math.sin(an)*r):ctx.moveTo(c[0]+Math.cos(an)*r,c[1]-10*Z+Math.sin(an)*r)}ctx.closePath();ctx.fillStyle='#ffd54a';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=OL;ctx.stroke()}}
 if(d.link){const e=[sx+d.link[0]*Z,sy+d.link[1]*Z*TL-H],sag=9*Z;ctx.beginPath();ctx.moveTo(top[0],top[1]);ctx.quadraticCurveTo((top[0]+e[0])/2,(top[1]+e[1])/2+sag*2,e[0],e[1]);ctx.lineWidth=1.6*Z;ctx.strokeStyle=OL;ctx.stroke();
  for(let i=1;i<6;i++){const u=i/6,a=1-u,x=a*a*top[0]+2*a*u*((top[0]+e[0])/2)+u*u*e[0],y=a*a*top[1]+2*a*u*((top[1]+e[1])/2+sag*2)+u*u*e[1],tv=tw(i+7);ctx.fillStyle='rgba(255,222,120,'+(.3*tv)+')';ctx.beginPath();ctx.arc(x,y,5*Z,0,7);ctx.fill();ctx.fillStyle=BULB[(i+1)%4];ctx.beginPath();ctx.arc(x,y,2.3*Z,0,7);ctx.fill()}}
 ctx.lineCap='butt'}
function giftBox(c){const P=[['#e63946','#ffd36e'],['#4a7fd6','#ffffff'],['#2f9e6b','#ffb3b3']][c%3];RR(-14,-22,28,22,3,P[0]);RR(-3,-22,6,22,0,P[1]);RR(-14,-14,28,5,0,P[1]);B(-6,-26,6,4,P[1],P[1]);B(6,-26,6,4,P[1],P[1]);DOT(0,-25,2.6,2.6,P[1])}
function rudolph(d){const tw=.6+.4*Math.sin(NOW/320);
 for(const x of[-17,-8,10,19]){RR(x-3,-26,6,26,3,'#8a5a3a')}
 B(0,-38,28,16,'#b07a4a','#7a4f2d');DOT(-26,-40,5,5,'#fff');
 RR(14,-62,13,26,6,'#b07a4a');B(34,-62,13,11,'#b07a4a','#7a4f2d');B(26,-72,4,6,'#b07a4a','#7a4f2d');
 ctx.lineCap='round';for(const sd of[-1,1]){ctx.strokeStyle='#e9dcb8';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(30+sd*3,-71);ctx.quadraticCurveTo(28+sd*10,-86,34+sd*12,-96);ctx.moveTo(30+sd*7,-82);ctx.lineTo(24+sd*14,-86);ctx.stroke()}ctx.lineCap='butt';
 DOT(36,-65,2.2,2.6,'#3b2a35');
 lampSprite(46,-60,22*tw+12,'255,60,60',.55);DOT(46,-60,6,6,'#ff3b3b');DOT(44.5,-61.5,2,2,'#ffd0d0');
 RR(-14,-50,28,6,3,'#c0392b');for(const x of[-10,-2,6,12])DOT(x,-42,2.6,2.6,'#ffd36e');
 RR(15,-48,14,5,2,'#2f9e6b')}
function lampSprite(x,y,r,rgb,a){const gr=ctx.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+rgb+','+a+')');gr.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
function giftSled(){
 ctx.lineCap='round';for(const y of[-4,14]){ctx.strokeStyle=OL;ctx.lineWidth=6.5;ctx.beginPath();ctx.moveTo(-42,y);ctx.lineTo(36,y);ctx.quadraticCurveTo(48,y,48,y-10);ctx.stroke();ctx.strokeStyle='#dfeaff';ctx.lineWidth=3.6;ctx.stroke()}ctx.lineCap='butt';
 RR(-38,-24,76,20,6,'#c0392b');RR(-38,-8,76,5,0,'#8f2a20');
 [[-26,-24,0],[-8,-26,1],[10,-24,2],[24,-28,0],[-16,-42,2],[4,-44,0],[-30,-38,1]].forEach(([x,y,c])=>{ctx.save();ctx.translate(x,y);ctx.scale(.85,.85);giftBox(c);ctx.restore()});
 B(-34,-22,5,5,'#ffd36e','#c9a227')}

let curMap='forest';buildTrack(TRACKS.forest);
function loadMap(id){if(curMap!==id){buildTrack(TRACKS[id]||TRACKS.forest);curMap=id}}
function drawDecor(d,sx,sy,Z){
 if(d.k==='ap')return drawArch(d,sx,sy,Z);
 const sc=Z*(d.s||1)*(d.k==='t'?1.35:1.25);
 ctx.setTransform(D,0,0,D,0,0);ctx.translate(sx,sy);ctx.scale(sc,sc);LW=2.2/sc;
 ctx.fillStyle=TH.night?'rgba(10,18,60,.28)':'rgba(70,40,60,.18)';ctx.beginPath();ctx.ellipse(0,0,d.k==='s'?40:d.k==='h'?34:d.k==='big'?44:d.k==='gsled'?44:d.k==='rud'?40:24,10,0,0,7);ctx.fill();
 if(d.k==='t'&&TH.xmas){xmasTree(d)}
 else if(d.k==='big'){xmasTree(d,1);xmasTree(d)}
 else if(d.k==='gift')giftBox(d.c)
 else if(d.k==='rud')rudolph(d)
 else if(d.k==='gsled')giftSled()
 else if(d.k==='t'){const c=TH.trees[d.c%TH.trees.length];RR(-5,-30,10,30,3,'#d9a98a');B(-17,-38,19,17,c[0],c[1]);B(17,-38,19,17,c[0],c[1]);B(0,-56,26,24,c[0],c[1])}
 else if(d.k==='b'){B(-10,-10,18,11,'#7fd98c','#4fb866');B(12,-9,17,10,'#8fe39a','#4fb866');B(0,-16,19,12,'#8fe39a','#4fb866');[[-12,-18],[3,-24],[14,-14],[-3,-11],[9,-8],[-16,-9]].forEach(([x,y])=>{DOT(x,y,4.2,4.2,'#ff4f6d');DOT(x-1.2,y-1.4,1.3,1.3,'#fff')})}
 else if(d.k==='m'){const c=TH.caps[d.c%3];for(const[x,q]of[[-8,1],[16,.7]]){ctx.save();ctx.translate(x,0);ctx.scale(q,q);RR(-5,-14,10,14,4,'#fff3e0');B(0,-18,17,12,c[0],c[1]);DOT(-5,-21,3,2.4,'#fff');DOT(6,-17,2.5,2,'#fff');ctx.restore()}}
 else if(d.k==='h'){const c=TH.caps[d.c%3];RR(-24,-54,48,54,12,'#fff3e0');RR(-7,-28,14,28,7,'#d9a07c');B(14,-38,6,6,'#ffe9a0','#f2c14e');
  B(0,-62,60,36,c[0],c[1]);[[-26,-68,7],[8,-86,8],[32,-62,6],[-4,-58,5]].forEach(([x,y,r])=>DOT(x,y,r,r*.8,'#fff'))}
 else{RR(-32,-50,64,50,10,'#fff0dc');RR(-8,-28,16,28,8,'#e89aa8');B(18,-34,7,7,'#ffe9a0','#f2c14e');
  B(0,-66,50,40,'#ff6f8a','#d9435f');[[-26,-62],[-10,-80],[12,-78],[28,-60],[0,-62],[-16,-50],[18,-48]].forEach(([x,y])=>DOT(x,y,3,2.2,'#ffe9a8'));
  B(-13,-100,11,6,'#7fd98c','#4fb866');B(13,-100,11,6,'#7fd98c','#4fb866');B(0,-104,10,7,'#8fe39a','#4fb866')}
}

/* ---------- 카트 (윗면+옆면이 보이는 스프라이트) ---------- */
const PCOL=['#ff8fab','#7ec8e3','#ffd166','#9be3a0','#c3a6ff','#ffb08a'],ICON={acorn:'🌰',strawberry:'🍓',teacup:'🍵',mushroom:'🍄',lemon:'🍋',blueberry:'🫐'};
function sup(rx,ry,n,tp){const o=[];for(let i=0;i<28;i++){const t=i/28*6.2832,c=Math.cos(t),s=Math.sin(t);let x=rx*Math.sign(c)*Math.abs(c)**(2/n),y=ry*Math.sign(s)*Math.abs(s)**(2/n);if(tp&&x>0)y*=1-tp*x/rx;o.push([x,y])}return o}
const KD={acorn:{sh:sup(27,19,2.4,.15),c:'#e8b878',sd:'#b98a54'},strawberry:{sh:sup(27,20,2.2,.35),c:'#ff6b86',sd:'#c93a58'},
 teacup:{sh:sup(22,22,2,0),c:'#fffaf5',sd:'#b7cde6'},mushroom:{sh:sup(27,22,2.6,0),c:'#c9b3ff',sd:'#8e76d6'},
 lemon:{sh:sup(30,17,1.7,0),c:'#ffe35a',sd:'#d9ae2a'},blueberry:{sh:sup(23,23,2,0),c:'#6f86e8',sd:'#3f55b3'}};
Object.values(KD).forEach(d=>{d.rx=Math.max(...d.sh.map(p=>p[0]));d.ry=Math.max(...d.sh.map(p=>p[1]))});
const HAT={acorn:['#b0764f','#8a5638',1,'#6e4128'],strawberry:['#ff6b86','#c93a58',1,'#5fb866'],teacup:['#fffaf5','#b7cde6',1,'#8fb7e8'],
 mushroom:['#c9b3ff','#8e76d6',1.45,'#fff'],lemon:['#ffe35a','#d9ae2a',1,'#6cc070'],blueberry:['#6f86e8','#3f55b3',1,'#ffe08a']};
function drawKart(k,sx,sy,S){
 const rl=k.roll,rt=rl?rl.t/rl.dur:0;let pt=0,cs=1,lift=0,aa=k.a;
 if(rl){if(rl.type===1)aa+=Math.sin(rt*18)*.09*(1-rt);else if(rl.type===2)pt=.5*Math.sin(Math.PI*Math.min(1,rt));
  else{const th=rl.dir*6.283*rt*rt*(3-2*rt);cs=Math.cos(th);lift=Math.abs(Math.sin(th))*20}}
 const sk=KD[k.skin]?k.skin:'acorn',d=KD[sk],c=Math.cos(aa),s=Math.sin(aa),HK=11,Ls=[0,2.2,4.4,6.6,8.8,11];
 const M=z=>ctx.setTransform(D*S*c,D*S*(TL*s-pt),-D*S*s*cs,D*S*TL*c*cs,D*sx,D*(sy-(z+lift)*S));
 const P=()=>{ctx.beginPath();d.sh.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath()};
 const E=(x,y,rx,ry,col,st)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fillStyle=col;ctx.fill();if(st){ctx.lineWidth=1.5;ctx.strokeStyle=st;ctx.stroke()}};
 ctx.lineJoin='round';
 M(-lift);ctx.fillStyle='rgba(70,40,60,.22)';ctx.beginPath();ctx.ellipse(4,5,d.rx+4,d.ry+4,0,0,7);ctx.fill();
 M(2);if(TH.sled){for(const y of[-1,1]){ctx.beginPath();ctx.roundRect(-d.rx-8,y*(d.ry-2)-3.6,2*d.rx+22,7.2,3.6);ctx.fillStyle='#dfeaff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OL;ctx.stroke();ctx.beginPath();ctx.arc(d.rx+13,y*(d.ry-2)-1,3.2,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.75)';ctx.fillRect(-d.rx-2,y*(d.ry-2)-2,2*d.rx+8,1.6)}
  M(0);ctx.fillStyle='rgba(255,214,120,.16)';ctx.beginPath();ctx.ellipse(d.rx+34,0,34,d.ry+4,0,0,7);ctx.fill()}
 else{for(const x of[-15,15])for(const y of[-1,1]){ctx.beginPath();ctx.ellipse(x,y*(d.ry-1),7.5,4.8,0,0,7);ctx.fillStyle='#5b4a63';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OL;ctx.stroke()}}
 for(const z of Ls){M(z);P();ctx.lineWidth=5;ctx.strokeStyle=OL;ctx.stroke()}
 for(let i=0;i<5;i++){M(Ls[i]);P();ctx.fillStyle=d.sd;ctx.fill()}
 if(sk==='teacup'){M(6);ctx.beginPath();ctx.arc(-d.rx-2,0,6.5,Math.PI/2,Math.PI*1.5);ctx.lineCap='round';ctx.lineWidth=9;ctx.strokeStyle=OL;ctx.stroke();ctx.lineWidth=4.5;ctx.strokeStyle='#fffaf5';ctx.stroke();ctx.lineCap='butt'}
 M(HK);P();ctx.fillStyle=cs<0?'#6b5870':d.c;ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle=d.sd;ctx.stroke();
 if(cs<0){}else if(sk==='acorn'){E(-4,0,17,17,'#b0764f','#7a4a2e');E(-4,0,3.6,3.6,'#7a4a2e')}
 else if(sk==='strawberry'){[[-12,-11],[-12,11],[0,-13],[0,13],[11,-9],[11,9],[-20,0]].forEach(([x,y])=>E(x,y,2.3,1.6,'#ffe9a8'));
  for(let i=0;i<5;i++){ctx.save();ctx.translate(-6,0);ctx.rotate(i*1.2566);E(8,0,8,3.6,'#7fd98c','#3f9a56');ctx.restore()}}
 else if(sk==='teacup'){E(0,0,15,15,'#e0a46f','#a9c8e8');E(-3,-3,7,5,'#f0c595')}
 else if(sk==='mushroom'){[[-10,-8,5],[5,-12,4],[10,6,5.5],[-9,10,3.5],[-1,0,3]].forEach(([x,y,r])=>E(x,y,r,r*.8,'#fff'))}
 else if(sk==='lemon'){E(d.rx-1,0,3.5,3,'#d9ae2a','#a98318');E(-d.rx+1,0,3.5,3,'#d9ae2a','#a98318');
  [[-8,-5],[4,6],[10,-4],[-16,4],[-2,-8]].forEach(([x,y])=>E(x,y,1.6,1.2,'#f2c335'));ctx.save();ctx.translate(-4,0);ctx.rotate(-.6);E(7,0,9,4,'#7fd98c','#3f9a56');ctx.restore()}
 else{ctx.beginPath();for(let i=0;i<10;i++){const r=i%2?3:7,a=i*.6283-1.57;i?ctx.lineTo(4+Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(4+Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath();ctx.fillStyle='#2f3f95';ctx.fill()}
 E(-6,-7,8,3.5,'rgba(255,255,255,.35)');
 for(const y of[-1,1])E(d.rx-5,y*6.5,2.8,2.4,'#fff6b0',OL);
 // 몸(작게) + 머리(크게)
 ctx.setTransform(D,0,0,D,0,0);LW=1.6+S*1.1;
 const bx=sx-3*c*S,by=sy-(HK+lift)*S-3*s*S*TL,hr=13*S,hy=by-19*S,face=s>-.35&&cs>=0;
 B(bx,by-5*S,7.5*S,7*S,PCOL[k.ci%6],'#8a6b86');
 B(bx,hy,hr,hr,face?'#ffe3cc':'#7a5646',face?'#f0bf9f':'#5a3f33');
 if(face){const fx=bx+c*hr*.42,fy=hy+hr*.12+Math.max(0,s)*hr*.1;
  for(const e of[-1,1]){DOT(fx+e*hr*.32,fy,hr*.13,hr*.2,'#3b2a35');DOT(fx+e*hr*.32+hr*.04,fy-hr*.07,hr*.04,hr*.05,'#fff');DOT(fx+e*hr*.62,fy+hr*.3,hr*.17,hr*.1,'rgba(255,120,150,.5)')}}
 const h=HAT[sk];B(bx,hy-hr*.62,hr*h[2]*1.05,hr*.5,h[0],h[1]);B(bx,hy-hr*1.1,hr*.2,hr*.2,h[3],h[1]);
 return hy-hr*1.3;
}
function tag(k,sx,top){
 ctx.setTransform(D,0,0,D,0,0);ctx.font='bold 14px Jua,sans-serif';ctx.textAlign='center';
 const nm=(k.bd?k.bd+' ':'')+k.name,w=ctx.measureText(nm).width+16,y=top-10;
 ctx.fillStyle=PCOL[k.ci%6];ctx.beginPath();ctx.roundRect(sx-w/2,y-11,w,21,10);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OL;ctx.stroke();
 ctx.lineWidth=3;ctx.strokeStyle=OL;ctx.strokeText(nm,sx,y+4);ctx.fillStyle='#fff';ctx.fillText(nm,sx,y+4);
 if(k===me){ctx.beginPath();ctx.moveTo(sx-6,y+10);ctx.lineTo(sx+6,y+10);ctx.lineTo(sx,y+17);ctx.closePath();ctx.fillStyle=PCOL[k.ci%6];ctx.fill();ctx.stroke()}
}

/* ---------- 상태 ---------- */
let fins=[],over=false,shake=0,ws,closed=false,myId=0,room={players:[],host:0,code:''},me=null,remotes=new Map(),racing=false,goTime=0,keys={},ps=[],lastSend=0,last=0,lastC=null,DT=.016;
const assist=2;   // 조작 도우미 '강함'으로 고정 (설정 화면 없음)
let held=null,rollUntil=0,boxOn=[],boxReq=[],objs=new Map(),emos=[],spec=false,tok=null,roomCode=null,NOWT=0;   // v6: 들고 있는 아이템 / 상자 켜짐 / 날아다니는 물체 / 이모지 / 관전 / 재접속 토큰
let AC=null;
function audioInit(){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch{}}
function snd(hard,v){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=hard?'sine':'triangle';
 o.frequency.setValueAtTime(hard?150:720,t);o.frequency.exponentialRampToValueAtTime(hard?42:260,t+(hard?.28:.06));
 g.gain.setValueAtTime(v*(hard?.9:.3),t);g.gain.exponentialRampToValueAtTime(.001,t+(hard?.32:.08));o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+.35);
 if(hard){const n=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*.12,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);n.buffer=b;const ng=AC.createGain();ng.gain.value=v*.35;n.connect(ng);ng.connect(AC.destination);n.start(t)}}catch{}}
// 충돌 연출: 가벼우면 '톡'+먼지, 세면 '쿵'+별가루, 화면 흔들림은 직접 부딪힌 사람에게만
function boing(v,f0){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f0*2.1,t+.09);o.frequency.exponentialRampToValueAtTime(f0*1.3,t+.2);
 g.gain.setValueAtTime(v*.32,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+.26)}catch{}}
function tone(f,d,ty,v,f2){if(!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=ty||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.02)}catch{}}
const ringFx=(x,y,c,r)=>ps.push({ty:'r',x,y,z:10,vx:0,vy:0,vz:0,g:0,l:.4,ml:.4,r:r||1,c});
const burstFx=(x,y,n,cols,sp)=>{for(let q=0;q<n;q++){const an=Math.random()*6.283,v=(sp||180)*(.4+Math.random()*.8);ps.push({ty:'s',x,y,z:10,vx:Math.cos(an)*v,vy:Math.sin(an)*v*.7,vz:50+Math.random()*100,g:260,l:.5,ml:.5,c:cols[q%cols.length],ph:q})}};
const EMOJI=['👏','🔥','😂','😭','❤️','😎'];
function bell(v){if(!AC)return;try{const t=AC.currentTime;[[0,1],[.13,.8]].forEach(([dl,m])=>[[1568,.5],[2349,.26],[3136,.14]].forEach(([f,a])=>{const o=AC.createOscillator(),gn=AC.createGain();o.type='sine';o.frequency.value=f*(dl?1.12:1);gn.gain.setValueAtTime(0,t+dl);gn.gain.linearRampToValueAtTime(v*m*a*.32,t+dl+.006);gn.gain.exponentialRampToValueAtTime(.001,t+dl+.32);o.connect(gn);gn.connect(AC.destination);o.start(t+dl);o.stop(t+dl+.36)}))}catch{}}
function hitFx(x,y,s,mine,ram){const hard=s>=COLP.recoilFrom,pw=Math.min(1,s/400);
 for(let q=0;q<(hard?8:4);q++)ps.push({ty:'d',x,y,z:6,vx:(Math.random()-.5)*(hard?160:80),vy:(Math.random()-.5)*(hard?160:80),vz:20,g:0,l:.45,ml:.45});
 if(hard&&TH.sled)for(let q=0;q<26;q++){const an=Math.random()*6.283,v=60+Math.random()*190;ps.push({ty:'d',x,y,z:8,vx:Math.cos(an)*v,vy:Math.sin(an)*v*.7,vz:30+Math.random()*90,g:140,l:.55+Math.random()*.35,ml:.9,c:q%3?'#ffffff':'#d4e6ff',r:.35+Math.random()*.4})}
 // 범퍼카 연출: 부딪힌 자리에 번지는 링 + 별가루 (가벼운 접촉도 작게 반짝)
 ps.push({ty:'r',x,y,z:10,vx:0,vy:0,vz:0,g:0,l:.35,ml:.35,r:(ram?1.5:1)*(.6+pw*.9),c:ram?'#ffb347':'#ffffff'});
 for(let q=0;q<(hard?12:4)+(ram?6:0);q++)ps.push({ty:'s',x,y,z:12,vx:(Math.random()-.5)*(150+pw*200),vy:(Math.random()-.5)*(150+pw*200),vz:50+Math.random()*100,g:260,l:.5,ml:.5,c:SC[q%4],ph:q});
 snd(hard,mine?1:.45);boing(mine?1:.5,260+Math.random()*180+(ram?120:0));if(mine&&s>=COLP.ramFrom)shake=Math.min(1,.25+s/420)}
const tx=o=>ws&&ws.readyState===1&&ws.send(JSON.stringify(o));
const show=n=>{['home','lobby'].forEach(s=>$(s).classList.toggle('hide',s!==n));$('hud').classList.toggle('hide',n!=='game')};
const fmt=ms=>{const s=ms/1000;return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')};
function big(txt,ms){const e=$('big');e.textContent=txt;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');clearTimeout(big.t);if(ms)big.t=setTimeout(()=>e.textContent='',ms)}
function toast(m,force,ms){if(!force)return;/* 안내창은 모두 꺼 둠. 필요한 것만 toast(문구,1)로 호출 */const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',ms||2500)}

function mk(pl,s){const back=70+(s>>1)*80,n=Math.round(back/SP),i=(N-n)%N,t=tan(i),side=(s&1?1:-1)*34,a=Math.atan2(t[1],t[0]);
 const x=T[i][0]-t[1]*side,y=T[i][1]+t[0]*side;
 return{id:pl.id,name:pl.name,bd:pl.bd||'',skin:pl.skin,ci:room.players.findIndex(q=>q.id===pl.id),x,y,a,vx:0,vy:0,kx:0,ky:0,w:0,av:0,steer:0,roll:null,g:0,ack:0,p:-n,idx:i,dist:0,drift:0,gauge:0,boost:0,tx:x,ty:y,ta:a,tp:-n,dl:0,bo:0,fin:0,time:0,shUntil:0}}

/* ---------- 입력 ---------- */
const KM={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ShiftLeft:'shift',ShiftRight:'shift',Space:'space'},ITEMKEY={KeyZ:1,KeyX:1,ControlLeft:1};
let dbgCol=false;
addEventListener('keydown',e=>{
 if(e.code==='F2'&&!e.repeat){e.preventDefault();dbgCol=!dbgCol;toast('충돌 모양 보기: '+(dbgCol?'켜짐':'꺼짐'))}const k=KM[e.code];if(k){keys[k]=1;if(racing)e.preventDefault()}
 if(racing&&!e.repeat){if(ITEMKEY[e.code]){e.preventDefault();useItem()}else if(/^Digit[1-6]$/.test(e.code)){e.preventDefault();sendEmo(+e.code.slice(5)-1)}}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)keys[k]=0});
addEventListener('blur',()=>keys={});

/* ---------- v6 아이템 / 이모지 ---------- */
function useItem(){const t=performance.now();if(spec||!held||t<rollUntil||t<goTime)return;const it=held;held=null;tx({t:'use'});
 if(it==='shield'){me.shUntil=t+IT.SHIELD_MS;tone(700,.25,'sine',.2,1100)}
 else tone(it==='bomb'?220:520,.2,'triangle',.2,it==='bomb'?110:300)}
let emoCool=0;
function sendEmo(i){const t=performance.now();if(t<emoCool||!ws)return;emoCool=t+900;tx({t:'emo',e:i});$('emo').classList.add('cool');setTimeout(()=>$('emo').classList.remove('cool'),900)}
function feed(txt){const f=$('feed'),d=document.createElement('div');d.textContent=txt;f.append(d);setTimeout(()=>d.remove(),2500)}
/* ---------- 주행 물리 ---------- */
function step(dt,t){
 if(spec)return;
 const k=me,go=t>=goTime;
 kartStep(k,{go,up:keys.up,down:keys.down,left:keys.left,right:keys.right,shift:keys.shift,space:keys.space,assist},dt,TRK);
 if(k.padFx){k.padFx=0;ringFx(k.x,k.y,TH.night?'#9cb6ff':'#ffd25e',1.2);tone(520,.3,'square',.07,1200);burstFx(k.x,k.y,8,['#ffe27a','#fff','#ffb84a'],160)}   // v6: 부스트 패드
 if(k.mtFx){const sg=k.mtFx;k.mtFx=0;ringFx(k.x,k.y,['#6fc3ff','#ffa94d','#ff7bd5'][sg-1],.8+sg*.3);tone(280,.28,'sawtooth',.1,700+sg*250);burstFx(k.x,k.y,6+sg*4,[['#6fc3ff','#bfe6ff'],['#ffa94d','#ffe0a8'],['#ff7bd5','#ffc2ec']][sg-1],120+sg*40)}   // 드리프트 미니터보
 // 아이템 상자 줍기: 가까워지면 서버에 요청 (서버가 거리/주인 확인 후 아이템 지급)
 if(go&&!held&&t>=rollUntil)for(const b of TRK.boxes){if(boxOn[b.id]&&Math.hypot(k.x-b.x,k.y-b.y)<IT.PICK_R&&!(boxReq[b.id]>t-400)){boxReq[b.id]=t;tx({t:'pk',b:b.id});boxOn[b.id]=0;{const id=b.id;setTimeout(()=>{if(boxReq[id]===t&&!held)boxOn[id]=1},700)}break}}   // 먹는 순간 바로 사라짐(서버가 거절하면 0.7초 뒤 복구)
 // 겹침만 풀어줌 (충돌 충격은 서버가 한 번만 확정해서 'hit'으로 보내 줌 — 지연이 있어도 모두에게 같은 결과)
 if(go)remotes.forEach(r=>{const c=contactCaps(k,r);if(c){const m1=kartMass(k),m2=kartMass(r);k.x+=c.nx*c.pen*m2/(m1+m2);k.y+=c.ny*c.pen*m2/(m1+m2)}});
 if(!k.fin&&!k.sent&&k.p>=LAPS*N){k.sent=1;tx({t:'fin'})}
}
const SC=['#fff3a0','#ffd1e8','#ffffff','#ffe08a'];
function emit(k){const c=Math.cos(k.a),s=Math.sin(k.a),sp=Math.hypot(k.vx||0,k.vy||0);
 if((k.g||0)>.12&&sp>60&&Math.random()<.6)for(const sd of[-1,1])ps.push({ty:'l',x:k.x-c*17-s*sd*21,y:k.y-s*17+c*sd*21,z:3,vx:-c*40+(Math.random()-.5)*70,vy:-s*40+(Math.random()-.5)*70,vz:70+Math.random()*70,g:320,l:.5,ml:.5,c:(TH.leaf||['#6fcf6a','#8fe07a','#4fb866'])[(Math.random()*3)|0],ph:Math.random()*6});   // 풀숲에서 바퀴 뒤로 튀는 풀잎
 if(k.dl&&Math.random()<.5)for(const sd of[-1,1])ps.push({ty:'d',x:k.x-c*18-s*sd*20,y:k.y-s*18+c*sd*20,z:3,vx:-c*25+(Math.random()-.5)*40,vy:-s*25+(Math.random()-.5)*40,vz:14+Math.random()*16,g:0,l:.55,ml:.55});
 if(k.dl>=2&&Math.random()<.85){const cl=['#6fc3ff','#ffa94d','#ff7bd5'][Math.min(2,k.dl-2)];for(const sd of[-1,1])ps.push({ty:'s',x:k.x-c*18-s*sd*20,y:k.y-s*18+c*sd*20,z:4,vx:-c*60+(Math.random()-.5)*110,vy:-s*60+(Math.random()-.5)*110,vz:25+Math.random()*50,g:220,l:.28,ml:.28,c:cl,ph:Math.random()*6})}   // v6: 드리프트 단계별 불꽃(파랑→주황→분홍)
 if(k===me&&k.dl!==(k.pdl||0)){if(k.dl>=2)tone(480+k.dl*170,.13,'triangle',.18);k.pdl=k.dl}
 if(k.bo&&!k.pbo&&TH.sled)bell(k===me?1:.3);
 if(k.bo&&!k.pbo)for(let i=0;i<14;i++){const an=Math.random()*6.283,v=70+Math.random()*130;ps.push({ty:'s',x:k.x,y:k.y,z:12,vx:Math.cos(an)*v,vy:Math.sin(an)*v*.7,vz:60+Math.random()*110,g:260,l:.5+Math.random()*.2,ml:.65,c:SC[i%4],ph:Math.random()*6})}
 if(k.bo&&Math.random()<.7)ps.push({ty:'s',x:k.x-c*26,y:k.y-s*26,z:8,vx:-c*90+(Math.random()-.5)*50,vy:-s*90+(Math.random()-.5)*50,vz:30+Math.random()*50,g:200,l:.3,ml:.3,c:SC[(Math.random()*4)|0],ph:Math.random()*6});
 k.pbo=k.bo}

/* ---------- 그리기 ---------- */
const ks=()=>me?[me,...remotes.values()]:[...remotes.values()];
function drawBox(b,sx,sy,Z,t){const dim=held&&me&&!spec;if(dim)ctx.globalAlpha=.4;const u=Z*1.5,bob=Math.sin(t/260+b.id)*3*u,night=TH.night||TH.sled;ctx.setTransform(D,0,0,D,0,0);
 ctx.fillStyle='rgba(60,40,70,.18)';ctx.beginPath();ctx.ellipse(sx,sy,15*u,6*u,0,0,7);ctx.fill();
 const y=sy-24*u+bob;ctx.lineWidth=2.5;ctx.strokeStyle=OL;ctx.lineJoin='round';
 if(night){ctx.beginPath();ctx.roundRect(sx-15*u,y-14*u,30*u,28*u,4*u);ctx.fillStyle=['#e63946','#4a7fd6','#2f9e6b'][b.id%3];ctx.fill();ctx.stroke();ctx.fillStyle='#ffd36e';ctx.fillRect(sx-3*u,y-14*u,6*u,28*u);ctx.fillRect(sx-15*u,y-3*u,30*u,6*u);
  ctx.beginPath();ctx.ellipse(sx-6*u,y-18*u,6*u,4*u,-.5,0,7);ctx.ellipse(sx+6*u,y-18*u,6*u,4*u,.5,0,7);ctx.fill();ctx.stroke()}
 else{ctx.save();ctx.translate(sx,y);ctx.rotate(Math.sin(t/500+b.id)*.12);ctx.beginPath();ctx.roundRect(-15*u,-15*u,30*u,30*u,8*u);ctx.fillStyle=['#ffb3c8','#ffe08a','#b9e6a5'][b.id%3];ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold '+Math.round(20*u)+'px Jua,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle=OL;ctx.lineWidth=3;ctx.strokeText('?',0,1);ctx.fillText('?',0,1);ctx.restore()}
 ctx.textBaseline='alphabetic';ctx.globalAlpha=1}
function drawObj(o,sx,sy,Z,t){const u=Z*1.5;ctx.setTransform(D,0,0,D,0,0);ctx.lineWidth=2.5;ctx.strokeStyle=OL;
 if(o.k==='jam'){ctx.fillStyle='#ee5b82';ctx.beginPath();ctx.ellipse(sx,sy,32*u,19*u,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#ff9bb4';ctx.beginPath();ctx.ellipse(sx-8*u,sy-5*u,10*u,5*u,-.4,0,7);ctx.fill();
  ctx.font=Math.round(22*u)+'px sans-serif';ctx.textAlign='center';ctx.fillText('🍓',sx,sy-4*u+Math.sin(t/300+o.id)*2*u)}
 else{const y=sy-16*u,bl=(t/90|0)%2;ctx.fillStyle='rgba(60,40,70,.18)';ctx.beginPath();ctx.ellipse(sx,sy,13*u,5*u,0,0,7);ctx.fill();
  ctx.beginPath();ctx.arc(sx,y,13*u,0,7);ctx.fillStyle=bl?'#e0663a':'#7a5036';ctx.fill();ctx.stroke();ctx.beginPath();ctx.roundRect(sx-14*u,y-17*u,28*u,10*u,5*u);ctx.fillStyle='#b98048';ctx.fill();ctx.stroke();
  ctx.fillStyle='#ffe27a';ctx.beginPath();ctx.arc(sx+5*u,y-22*u,(3+bl*2)*u,0,7);ctx.fill()}}
function kartExtras(k,sx,sy,top,Z,t){ctx.setTransform(D,0,0,D,0,0);
 if(k.shUntil>t){const u=Z*1.5,fl=k.shUntil-t<1200&&(t/90|0)%2;if(!fl){ctx.beginPath();ctx.ellipse(sx,sy-14*u,34*u,30*u,0,0,7);ctx.fillStyle='rgba(170,225,255,.28)';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='rgba(120,200,255,.95)';ctx.stroke();
  ctx.beginPath();ctx.ellipse(sx-12*u,sy-26*u,8*u,4*u,-.7,0,7);ctx.fillStyle='rgba(255,255,255,.7)';ctx.fill()}}
 if(k.fogUntil>t){ctx.font='34px sans-serif';ctx.textAlign='center';ctx.fillText('☁️',sx+Math.sin(t/200)*4,top-44)}
 for(const e of emos)if(e.id===k.id){const ag=t-e.t;if(ag<1900){const rise=Math.min(1,ag/180),y=top-26-rise*10-ag*.006;ctx.globalAlpha=ag>1500?(1900-ag)/400:1;
  ctx.beginPath();ctx.roundRect(sx-22,y-20,44,40,14);ctx.fillStyle='#fffaf2';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#f0b4c6';ctx.stroke();
  ctx.font='26px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(EMOJI[e.e],sx,y+1);ctx.textBaseline='alphabetic';ctx.globalAlpha=1}}}
function draw(t){
 NOW=t;
 const FX0=-690,FX1=1730,FY0=-1150,FY1=140,KS=1.6;
 const Z=Math.min(W/(FX1-FX0),H*.96/((FY1-FY0)*TL)),ox=W/2-(FX0+FX1)/2*Z,oy=H/2-(FY0+FY1)/2*Z*TL+H*.03;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=TH.bg||TH.grass;ctx.fillRect(0,0,cv.width,cv.height);
 ctx.setTransform(D*Z,0,0,D*Z*TL,D*ox,D*oy);ctx.drawImage(bake,WB.x,WB.y);
 const items=[];
 decor.forEach(d=>{const sx=d.x*Z+ox,sy=d.y*Z*TL+oy;if(sx<-160||sx>W+160||sy<-220||sy>H+160)return;items.push([d.y,()=>drawDecor(d,sx,sy,Z)])});
 if(boxOn.length)for(const b of TRK.boxes)if(boxOn[b.id]){const sx=b.x*Z+ox,sy=b.y*Z*TL+oy;items.push([b.y,()=>drawBox(b,sx,sy,Z,t)])}
 objs.forEach(o=>{const sx=o.x*Z+ox,sy=o.y*Z*TL+oy;items.push([o.y,()=>drawObj(o,sx,sy,Z,t)])});
 ks().forEach(k=>items.push([k.y,()=>{const sx=k.x*Z+ox,sy=k.y*Z*TL+oy,top=drawKart(k,sx,sy,KS*Z);tag(k,sx,top);kartExtras(k,sx,sy,top,Z,t)}]));
 items.sort((a,b)=>a[0]-b[0]).forEach(i=>i[1]());
 if(dbgCol)drawCol(Z,ox,oy);
 ctx.setTransform(D,0,0,D,0,0);
 ps.forEach(p=>{const x=p.x*Z+ox,y=p.y*Z*TL+oy-Math.max(0,p.z)*Z,a=p.l/p.ml;
  if(p.ty==='d'){ctx.globalAlpha=Math.min(1,a*1.4)*.85;ctx.beginPath();ctx.arc(x,y,(3+10*(1-a))*Z*1.5*(p.r||1),0,7);ctx.fillStyle=p.c||'#fffaf0';ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='rgba(170,135,120,.55)';ctx.stroke()}
  else if(p.ty==='r'){const q=1-a;ctx.globalAlpha=a*.9;ctx.beginPath();ctx.ellipse(x,y,(10+70*q)*Z*(p.r||1)*1.5,(10+70*q)*Z*(p.r||1)*1.5*TL,0,0,7);ctx.lineWidth=4*a+1;ctx.strokeStyle=p.c;ctx.stroke()}
  else if(p.ty==='l'){ctx.globalAlpha=Math.min(1,a*2);ctx.fillStyle=p.c;ctx.beginPath();ctx.ellipse(x,y,7.5*Z,3.6*Z,p.ph+p.l*8,0,7);ctx.fill()}
  else{ctx.globalAlpha=Math.min(1,a*2);const r=(5+4*a)*Z*1.6,ph=p.ph+p.l*9;ctx.beginPath();
   for(let i=0;i<10;i++){const rr=i%2?r*.45:r,an=ph+i*.6283,px=x+Math.cos(an)*rr,py=y+Math.sin(an)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}
   ctx.closePath();ctx.fillStyle=p.c;ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='#c99a4a';ctx.stroke()}});
 ctx.globalAlpha=1;
 if(me&&me.fogUntil>t){const a=Math.min(1,(me.fogUntil-t)/500,(t-(me.fogUntil-IT.CLOUD_MS))/250+.2),sx=me.x*Z+ox,sy=me.y*Z*TL+oy,g=ctx.createRadialGradient(sx,sy,60,sx,sy,Math.max(W,H)*.55);g.addColorStop(0,'rgba(236,240,250,0)');g.addColorStop(.35,'rgba(236,240,250,.82)');g.addColorStop(1,'rgba(236,240,250,.97)');ctx.globalAlpha=Math.max(0,a);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#fff';ctx.globalAlpha=Math.max(0,a)*.45;for(let i=0;i<7;i++){const x=((i*263+t*.03*(1+i%3))%(W+200))-100,y=H*(.1+.13*i)+Math.sin(t/700+i)*12;ctx.beginPath();ctx.ellipse(x,y,110,34,0,0,7);ctx.fill()}ctx.globalAlpha=1}}
function drawCol(Z,ox,oy){ctx.setTransform(D*Z,0,0,D*Z*TL,D*ox,D*oy);ctx.lineCap='round';
 ks().forEach(k=>{const c=capOf(k);ctx.beginPath();ctx.moveTo(c.ax,c.ay);ctx.lineTo(c.bx,c.by);
  ctx.lineWidth=c.r*2;ctx.strokeStyle=k===me?'rgba(255,60,90,.35)':'rgba(60,120,255,.35)';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(k.x,k.y);ctx.lineTo(k.x+Math.cos(k.a)*40,k.y+Math.sin(k.a)*40);ctx.stroke()});
 ctx.lineCap='butt'}
function bombs(dt){objs.forEach(o=>{if(o.k==='bomb'){o.x+=o.vx*dt;o.y+=o.vy*dt}})}
function rankOf(){const all=ks();if(me.fin)return me.fin;let r=all.filter(k=>k.fin).length+1;all.forEach(k=>{if(k!==me&&!k.fin&&k.p>me.p)r++});return r}
function hud(t){
 if(spec||!me){const all=[...remotes.values()].sort((a,b)=>b.p-a.p),L=all[0];if(L){$('hLap').textContent='🏁 '+Math.min(LAPS,Math.max(1,Math.floor(L.p/N)+1))+' / '+LAPS;$('hPos').textContent='👀 '+L.name;$('hTime').textContent=fmt(Math.max(0,t-goTime))}$('gauge').classList.add('hide');$('item').classList.add('hide');$('emo').classList.add('hide');return}
 $('gauge').classList.remove('hide');$('item').classList.remove('hide');$('emo').classList.remove('hide');
 {const roll=held&&t<rollUntil,ic=!held?'':roll?ITEMS[IT.KEYS[(t/70|0)%IT.KEYS.length]].emoji:ITEMS[held].emoji;if(ic!==hud.ic){hud.ic=ic;$('itIcon').textContent=ic;if(held&&!roll)$('item').classList.add('has')}$('item').classList.toggle('spin',!!roll);if(!held)$('item').classList.remove('has')}
 const lap=Math.min(LAPS,Math.max(1,Math.floor(me.p/N)+1));
 $('hLap').textContent='🏁 '+lap+' / '+LAPS;$('hPos').textContent=rankOf()+'등 / '+(remotes.size+1);
 $('hTime').textContent=me.fin?fmt(me.time):fmt(Math.max(0,t-goTime));
 $('gFill').style.width=me.gauge*100+'%';$('gauge').classList.toggle('full',me.gauge>=1);
 $('gTxt').textContent=me.boost>0?'🔥 부스터!':me.gauge>=1?'SPACE 부스터!':'Shift 드리프트로 채우기';
 const rem=goTime-t,c=rem>3000?'준비!':rem>0?String(Math.ceil(rem/1000)):rem>-800?'GO!':'';
 if(c!==lastC){lastC=c;if(c)big(c,c==='GO!'?800:0)}
}
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000||0);last=t;DT=dt;
 if(!racing||(!me&&!spec))return;
 step(dt,t);
 bombs(dt);
 remotes.forEach(r=>{r.tx+=((r.vx||0)+(r.kx||0))*dt;r.ty+=((r.vy||0)+(r.ky||0))*dt;r.ta+=(r.av||0)*dt;r.kx=(r.kx||0)*Math.exp(-2.8*dt);r.ky=(r.ky||0)*Math.exp(-2.8*dt);if(r.roll){r.roll.t+=dt;if(r.roll.t>=r.roll.dur)r.roll=null}const f=Math.min(1,dt*12);r.x+=(r.tx-r.x)*f;r.y+=(r.ty-r.y)*f;let da=r.ta-r.a;da=Math.atan2(Math.sin(da),Math.cos(da));r.a+=da*f;r.p=r.tp;emit(r)});
 if(me)emit(me);
 ps.forEach(p=>{p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vz-=p.g*dt});ps=ps.filter(p=>p.l>0);
 if(me&&t-lastSend>50){lastSend=t;const r=v=>Math.round(v*10)/10;tx({t:'s',x:r(me.x),y:r(me.y),a:Math.round(me.a*100)/100,p:me.p,d:me.dl,b:me.bo,vx:Math.round(me.vx),vy:Math.round(me.vy),kx:Math.round(me.kx),ky:Math.round(me.ky),av:Math.round((me.w||0)*100)/100,og:Math.round((me.g||0)*3),ak:me.ack})}
 draw(t);hud(t);
 if(shake>0){shake=Math.max(0,shake-dt*3.5);cv.style.transform='translate('+((Math.random()-.5)*16*shake)+'px,'+((Math.random()-.5)*16*shake)+'px) scale(1.03)'}else if(cv.style.transform)cv.style.transform='';
}
requestAnimationFrame(frame);

/* ---------- 로비/네트워크 ---------- */
const previews={};
function preview(id){if(previews[id])return previews[id];
 const pts=spline(TRACKS[id].cp,12),c=document.createElement('canvas');c.width=236;c.height=100;const g=c.getContext('2d');
 const TT=TRACKS[id].th;g.fillStyle=TT.night?'#8497dc':TT.grass;g.fillRect(0,0,236,100);if(TT.night){g.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<26;i++){g.beginPath();g.arc((i*89)%236,(i*47)%100,1+(i%3)*.5,0,7);g.fill()}}
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),sc=Math.min(210/(x1-x0),80/(y1-y0));
 const mx=p=>118+(p[0]-(x0+x1)/2)*sc,my=p=>50+(p[1]-(y0+y1)/2)*sc;
 g.lineJoin='round';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(mx(p),my(p)):g.moveTo(mx(p),my(p)));g.closePath();
 g.lineWidth=13;g.strokeStyle=TT.road.border;g.stroke();g.lineWidth=9;g.strokeStyle=TT.road.main;g.stroke();
 g.fillStyle='#ff7b93';g.beginPath();g.arc(mx(pts[0]),my(pts[0]),5,0,7);g.fill();
 return previews[id]=c}
function renderMaps(){const box=$('maps');box.textContent='';const my=(room.players.find(p=>p.id===myId)||{}).vote;
 Object.keys(TRACKS).forEach(id=>{const n=room.players.filter(p=>p.vote===id).length,d=document.createElement('div');d.className='mc'+(my===id?' me':'');
  const t=document.createElement('div'),v=document.createElement('div');t.textContent=TRACKS[id].icon+' '+TRACKS[id].name;v.textContent='🗳️ '+n+'표';
  d.append(preview(id),t,v);d.onclick=()=>tx({t:'vote',map:id});box.append(d)})}
function renderLobby(){renderMaps();
 $('code').textContent=room.code;$('link').value=location.origin+'/?room='+room.code;
 $('cnt').textContent=room.players.length+' / 6명'+(/^(localhost|127\.|192\.168\.)/.test(location.hostname)?'  ⚠️ 지금 주소는 친구가 열 수 없어요. 터널 주소(trycloudflare.com)로 다시 접속해 주세요':'');
 const ul=$('plist');ul.textContent='';
 room.players.forEach((p,i)=>{const li=document.createElement('li');li.style.borderColor=PCOL[i%6];
  li.textContent=ICON[p.skin]+' '+p.name+(p.id===room.host?' 👑':'')+(p.id===myId?' (나)':'')+(p.spec?' 👀':'')+(p.off?' 📴':'');ul.append(li)});
 const h=room.host===myId;$('start').classList.toggle('hide',!h);$('wait').classList.toggle('hide',h)
}
let titles=[];
function awards(){   // v6: 시상식 — 타이틀 카드가 1.1초 간격으로 하나씩 떠오름
 const box=$('awards');box.textContent='';if(!titles.length)return;
 const h=document.createElement('div');h.className='aw-h';h.textContent='🏅 이번 판 타이틀';box.append(h);
 titles.forEach((x,i)=>{const pl=room.players.find(q=>q.id===x.id)||{},d=document.createElement('div');d.className='aw'+(x.id===myId?' me':'');d.style.animationDelay=(.5+i*1.1)+'s';
  const a=document.createElement('b');a.textContent=x.title;const n=document.createElement('span');n.textContent=(pl.name||'?')+(x.id===myId?' (나)':'');d.append(a,n);box.append(d);
  setTimeout(()=>{tone(660+i*110,.18,'triangle',.1,990+i*110);},(.5+i*1.1)*1000)})}
function resetItems(){titles=[];{const b=$('awards');if(b)b.textContent=''}held=null;rollUntil=0;boxOn=TRK?TRK.boxes.map(()=>1):[];boxReq=[];objs.clear();emos=[];hud.ic=null;$('item').classList.remove('has','spin')}
const SS={get(){try{return JSON.parse(sessionStorage.getItem('acorn')||'null')}catch{return null}},set(v){try{v?sessionStorage.setItem('acorn',JSON.stringify(v)):sessionStorage.removeItem('acorn')}catch{}}};
let rcN=0,rcT=0;
function lost(code){   // 연결이 끊김: 같은 토큰으로 자동 재접속 시도 (서버가 45초 동안 자리를 지켜 줌)
 if(closed)return;
 if(code===4000){closed=true;SS.set(null);alert('다른 탭에서 같은 사람으로 접속해서 이 탭은 종료됐어요');location.href=location.pathname;return}
 if(!tok||!roomCode){alert('서버와 연결이 끊어졌어요');location.href=location.pathname;return}
 $('rc').classList.remove('hide');clearTimeout(rcT);
 if(++rcN>30){closed=true;SS.set(null);alert('다시 연결하지 못했어요');location.href=location.pathname;return}
 rcT=setTimeout(dial,rcN===1?300:1500)}
function dial(){
 let sock;try{sock=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)}catch{return lost()}
 sock.onopen=()=>tx({t:'rejoin',room:roomCode,tok});
 sock.onmessage=e=>onMsg(JSON.parse(e.data));
 sock.onclose=e=>{if(sock===ws)lost(e.code)}}
const medal=n=>['🥇','🥈','🥉'][n-1]||n+'등';
const tt=id=>{const x=titles.find(q=>q.id===id);return x?'  '+x.title:''};
function renderBoard(){
 const ol=$('blist');ol.textContent='';$('board').classList.toggle('hide',!fins.length);
 fins.slice().sort((a,b)=>a.place-b.place).forEach(f=>{const li=document.createElement('li');li.textContent=medal(f.place)+' '+f.name+(f.id===myId?' (나)':'')+'  '+fmt(f.time)+tt(f.id);ol.append(li)});
 if(over)room.players.forEach(p=>{if(!fins.some(f=>f.id===p.id)){const li=document.createElement('li');li.textContent='… '+p.name+' (아직 달리는 중)'+tt(p.id);ol.append(li)}});
 const host=room.host===myId;$('bagain').classList.toggle('hide',!host);$('bwait').classList.toggle('hide',host||!over)}
function onMsg(m){
 switch(m.t){
 case 'hi':myId=m.id;tok=m.tok;roomCode=m.room;SS.set({room:roomCode,tok});rcN=0;clearTimeout(rcT);$('rc').classList.add('hide');break;
 case 'norejoin':{SS.set(null);tok=roomCode=null;const sk=ws;ws=null;try{sk.close()}catch{}$('rc').classList.add('hide');show('home');$('go').disabled=false;break}
 case 'err':closed=true;SS.set(null);ws.close();alert(m.msg);location.href=location.pathname;break;
 case 'room':room=m;if(m.phase==='lobby'){fins=[];over=false;racing=false;spec=false;me=null;held=null;$('spec').classList.add('hide');big('',0);show('lobby');renderLobby()}break;
 case 'start':
  loadMap(m.map);if(m.tally)toast('🗺️ '+(TRACKS[m.map]||TRACKS.forest).name+' — '+(m.tally[m.map]||0)+'표로 결정!');
  remotes.clear();ps=[];lastC=null;fins=[];over=false;renderBoard();
  me=null;room.players.forEach(pl=>{if(m.slots[pl.id]==null)return;const k=mk(pl,m.slots[pl.id]);if(pl.id===myId)me=k;else remotes.set(pl.id,k)});
  spec=!me;resetItems();$('spec').classList.toggle('hide',!spec);
  goTime=performance.now()+m.in;racing=true;show('game');document.activeElement&&document.activeElement.blur();break;
 case 's':{const r=remotes.get(m.id);if(r){r.tx=m.x;r.ty=m.y;r.ta=m.a;r.tp=m.p;r.dl=m.d;r.bo=m.b;r.vx=m.vx;r.vy=m.vy;r.kx=m.kx||0;r.ky=m.ky||0;r.av=m.av||0;r.g=(m.og||0)/3}break}
 case 'hit':{const A=m.a===myId?me:remotes.get(m.a),Bk=m.b===myId?me:remotes.get(m.b);
  m.ev.forEach(e=>{const k=e.id===myId?me:remotes.get(e.id);if(!k)return;
   applyHit(k,e);if(e.id===myId){me.ack=Math.max(me.ack,m.seq);if(e.roll===3)toast('🌀 데굴데굴!')}});
  const ramHit=(m.att===m.a?A:Bk);
  if(m.att===myId&&m.s>=COLP.ramFrom)me.gauge=Math.min(1,me.gauge+COLP.ramGauge*Math.min(1,m.s/300));   // v5: 들이받으면 부스터 게이지 충전
  if(A&&Bk)hitFx(m.px,m.py,m.s,m.a===myId||m.b===myId,ramHit&&ramHit.bo&&m.s>=COLP.ramFrom);break}
 case 'fin':{const k=m.id===myId?me:remotes.get(m.id);if(k){k.fin=m.place;k.time=m.time}
  fins.push({id:m.id,name:k?k.name:'?',place:m.place,time:m.time});renderBoard();
  if(m.id===myId){big(m.place<=3?medal(m.place)+' '+m.place+'등!':m.place+'등으로 완주!',3200);toast('계속 달릴 수 있어요 🏎️')}
  else toast((k?k.name:'친구')+' 님이 '+medal(m.place)+(m.place<=3?' '+m.place+'등':'')+' 완주!');break}
 case 'needvote':{const me2=room.players.find(p=>p.id===myId)||{};const msg=m.host&&me2.vote?'🗳️ 아직 투표 안 한 친구: '+m.names.join(', ')+' — 시작 버튼을 한 번 더 누르면 그대로 시작해요':'🗳️ 가고 싶은 맵을 골라 주세요! (투표 안 하면 무작위로 정해질 수 있어요)';toast(msg,1,6000);$('maps').classList.add('nudge');setTimeout(()=>$('maps').classList.remove('nudge'),6000);break}
 case 'left':{const r=remotes.get(m.id);if(r)toast(r.name+' 님이 나갔어요');remotes.delete(m.id);break}
 case 'results':over=true;titles=m.titles||[];renderBoard();awards();break
 case 'resume':{   // 새로고침/끊김 뒤 복귀, 또는 경주 중 관전 입장
  loadMap(m.map);remotes.clear();ps=[];lastC=null;fins=[];over=false;me=null;resetItems();
  const fm=new Map(m.fins.map(f=>[f.id,f]));
  room.players.forEach(pl=>{const sl=m.slots[pl.id];if(sl==null)return;const k=mk(pl,sl),q=m.pos[pl.id],f=fm.get(pl.id);
   if(f){k.fin=f.place;k.time=f.time;fins.push({id:pl.id,name:pl.name,place:f.place,time:f.time})}
   if(pl.id===myId){me=k;const l=m.me&&m.me.last;if(l){k.x=l.x;k.y=l.y;k.a=l.a;k.p=l.p;k.idx=((Math.round(l.p)%N)+N)%N}if(f)k.sent=1}
   else{if(q){k.x=k.tx=q.x;k.y=k.ty=q.y;k.a=k.ta=q.a;k.p=k.tp=q.p}remotes.set(pl.id,k)}});
  spec=!me;$('spec').classList.toggle('hide',!spec);
  if(m.items){boxOn=m.items.boxes.slice();m.items.objs.forEach(o=>objs.set(o.id,o))}
  if(m.me&&m.me.item)held=m.me.item;
  goTime=performance.now()-m.ago;racing=true;renderBoard();show('game');document.activeElement&&document.activeElement.blur();break}
 case 'item':held=m.it;rollUntil=performance.now()+900;tone(420,.12,'square',.06,640);setTimeout(()=>tone(520,.12,'square',.06,780),150);setTimeout(()=>tone(660,.2,'square',.07,990),300);break
 case 'box':{boxOn[m.id]=m.on;const b=TRK&&TRK.boxes[m.id];if(b&&!m.on){burstFx(b.x,b.y,8,['#fff','#ffd36e','#ffb3c8'],150);if(m.by===myId)tone(880,.16,'triangle',.12,1320)}break}
 case 'obj':objs.set(m.id,{id:m.id,k:m.k,x:m.x,y:m.y,vx:m.vx,vy:m.vy,owner:m.owner});if(m.k==='bomb')tone(300,.35,'sawtooth',.07,120);break
 case 'objx':{const o=objs.get(m.id);objs.delete(m.id);if(o&&m.x!=null){burstFx(m.x,m.y,o.k==='bomb'?14:8,o.k==='bomb'?['#ffb347','#fff3a0','#ff7a59']:['#ff9bb4','#ffe3ea'],200);ringFx(m.x,m.y,o.k==='bomb'?'#ff9d3a':'#ff7ea0',1)}break}
 case 'ev':{const k=m.id===myId?me:remotes.get(m.id);if(!k)break;
  if(m.k==='shbreak'){k.shUntil=0;burstFx(k.x,k.y,12,['#bfe6ff','#fff'],200);tone(900,.2,'triangle',.12,300)}
  else if(m.k==='cloud'){k.fogUntil=performance.now()+m.ms;tone(200,.5,'sine',.15,90);burstFx(k.x,k.y,10,['#fff','#dfe6f5'],120)}
  else if(m.k==='swap'){const to=m.to===myId?me:remotes.get(m.to);const put=(q,sp)=>{q.x=q.tx=sp.x;q.y=q.ty=sp.y;q.a=q.ta=sp.a;q.vx=sp.vx;q.vy=sp.vy;q.kx=q.ky=0;q.p=q.tp=sp.p;q.idx=((Math.round(sp.p)%N)+N)%N;q.drift=0;q.dtm=0};
   [k,to].forEach(q=>{if(q){ringFx(q.x,q.y,'#7bd5ff',1.3);burstFx(q.x,q.y,10,['#7bd5ff','#fff'],180)}});
   if(m.id===myId&&to===me){}else if(m.id===myId)put(me,m.b);else if(m.to===myId)put(me,m.a);tone(500,.3,'triangle',.14,1000);boing(.15,300)}
  else if(m.id!==myId){if(m.k==='shield')k.shUntil=performance.now()+(m.ms||IT.SHIELD_MS)}break}
 case 'ihit':{const k=m.id===myId?me:remotes.get(m.id);burstFx(m.x,m.y,m.k==='bomb'?16:10,m.k==='bomb'?['#ffb347','#fff3a0','#ff7a59']:['#ff9bb4','#ffe3ea'],220);
  if(k){applyHit(k,m);if(m.k==='jam'){k.vx*=IT.SPIN_SLOW;k.vy*=IT.SPIN_SLOW}}
  if(m.id===myId){shake=m.k==='bomb'?.9:.5;boing(.2,m.k==='bomb'?120:180);if(m.k==='bomb')tone(160,.4,'sawtooth',.14,60)}break}
 case 'emo':{const k=m.id===myId?me:remotes.get(m.id),nm=k?k.name:(room.players.find(p=>p.id===m.id)||{}).name||'';if(EMOJI[m.e]){emos=emos.filter(e=>e.id!==m.id);emos.push({id:m.id,e:m.e,t:performance.now()});feed(nm+' '+EMOJI[m.e]);if(m.id!==myId)tone(980,.08,'sine',.05,1300)}break}
 }
}
const inv=(new URLSearchParams(location.search).get('room')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
if(inv){$('hint').textContent='친구가 초대했어요! 방 코드: '+inv;$('go').textContent='입장하기'}
const setHint=(m,bad)=>{$('hint').textContent=m;$('hint').style.color=bad?'#e0506f':''};
if(location.protocol==='file:'){setHint('⚠️ 파일을 직접 열면 안 돼요! 터미널에서 npm start 실행 후 브라우저 주소창에 http://localhost:3000 을 입력해 주세요.',1);$('go').disabled=true}
$('go').onclick=()=>{const name=$('nick').value.trim();
 if(!name){setHint('닉네임을 먼저 입력해 주세요!',1);$('nick').focus();return}
 audioInit();$('go').disabled=true;setHint('서버에 연결하는 중… (무료 서버는 처음에 1분 가까이 걸릴 수 있어요)');
 let opened=false;
 const fail=m=>{if(closed)return;closed=true;try{ws.close()}catch{}setHint(m,1);$('go').disabled=false;closed=false};
 try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)}catch(e){return fail('연결 주소가 올바르지 않아요.')}
 const to=setTimeout(()=>{if(!opened)fail('서버에 연결할 수 없어요. 서버가 켜져 있는지, 주소가 맞는지 확인해 주세요.')},70000);
 ws.onopen=()=>{opened=true;clearTimeout(to);tx(inv?{t:'join',room:inv,name}:{t:'create',name})};
 ws.onmessage=e=>onMsg(JSON.parse(e.data));
 ws.onerror=()=>{if(!opened){clearTimeout(to);fail('서버에 연결할 수 없어요. npm start 로 서버를 켠 뒤 http://localhost:3000 으로 접속했는지 확인해 주세요.')}};
 const sock=ws;ws.onclose=e=>{if(opened&&!closed&&sock===ws)lost(e.code)}};
$('nick').onkeydown=e=>{if(e.key==='Enter')$('go').click()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('link').value)}catch{$('link').select();document.execCommand('copy')}toast('초대 링크를 복사했어요!',1)};
$('link').onclick=e=>e.target.select();
$('start').onclick=()=>tx({t:'start'});

$('bagain').onclick=()=>{if(over||confirm('아직 경주 중이에요. 모두 대기실로 돌아갈까요?'))tx({t:'reset'});document.activeElement&&document.activeElement.blur()};
$('btitle').onclick=()=>$('blist').classList.toggle('hide');

/* ---------- v6: 이모지 버튼 / 새로고침 후 자동 재접속 ---------- */
EMOJI.forEach((e,i)=>{const b=document.createElement('button');b.textContent=e;b.title=(i+1)+'번 키';b.onclick=()=>{sendEmo(i);b.blur()};$('emo').append(b)});
{const sv=SS.get();if(sv&&sv.room&&sv.tok&&(!inv||inv===sv.room)&&location.protocol!=='file:'){tok=sv.tok;roomCode=sv.room;$('rc').classList.remove('hide');dial()}}
