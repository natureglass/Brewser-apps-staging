"use strict";
// ===== Dibujo =====
function circ(a,b,r,c){x.fillStyle=c;x.beginPath();x.arc(a,b,r,0,TAU);x.fill()}
function ell(a,b,rx,ry,c,an=0){x.fillStyle=c;x.beginPath();x.ellipse(a,b,rx,ry,an,0,TAU);x.fill()}
function emo(s,a,b,z){x.font=z+'px serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#000';x.fillText(s,a,b)}
function poly(c,...q){x.fillStyle=c;x.beginPath();q.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.fill()}
function box(a,b,w,h,c){x.fillStyle=c;x.fillRect(a,b,w,h)}
function pod(o,u){ell(o.x+4,o.y+9,31,25,'#0006');circ(o.x,o.y,29,'#2b3138');const g=x.createRadialGradient(o.x-8,o.y-8,3,o.x,o.y,26);g.addColorStop(0,'#eef3f7');g.addColorStop(1,'#66727d');circ(o.x,o.y,25,u<1?'#0b0e11':g);if(u<1)circ(o.x,o.y+(1-u)*14,25*(.4+.6*u),g);x.strokeStyle='#37e0ff';x.lineWidth=2;x.setLineDash([6,5]);x.beginPath();x.arc(o.x,o.y,21,0,TAU);x.stroke();x.setLineDash([])}
function weapon(k){const st='#e8eef3',dk='#8b98a5',gd='#e2b65a',L=(c,...q)=>{poly(c,...q);x.closePath();x.strokeStyle='#14100c';x.lineWidth=1;x.stroke()},H=(a,w)=>L('#7a4a22',[a,-2],[a+w,-2],[a+w,2],[a,2]),C=(c,w,a,d,b,e)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.arc(a,d,b,-e,e);x.stroke()};
if(k=='bumeran'){L('#d81f2a',[0,-18],[9,-14],[16,0],[9,14],[0,18],[3,9],[8,0],[3,-9]);box(10,-3,3,6,gd)}else if(k=='espada'){H(-4,11);circ(-5,0,3,gd);L(gd,[7,-8],[10,-8],[10,8],[7,8]);L(st,[10,-4],[38,-3],[46,0],[38,3],[10,4]);box(12,-.5,26,1,dk)}
else if(k=='katana'){H(-8,15);box(-5,-2,2,4,'#b22');box(1,-2,2,4,'#b22');circ(8,0,4,'#222');L(st,[9,-2],[34,-4],[50,-9],[44,-2],[30,1],[9,2])}
else if(k=='cuchillo'||k=='arrojadizos'){H(-3,9);L(dk,[5,-4],[7,-4],[7,4],[5,4]);L(st,[7,-3],[18,-4],[25,0],[17,3],[7,3])}
else if(k=='lanza'||k=='jabalina'||k=='tridente'){H(-18,56);box(32,-3,4,6,'#a33');if(k=='tridente'){L(gd,[36,-9],[40,-9],[40,9],[36,9]);for(const y of[-8,0,8])L(st,[40,y-2],[50,y-2],[55,y],[50,y+2],[40,y+2])}else L(k=='lanza'?st:gd,[36,-2],[42,-6],[56,0],[42,6],[36,2])}
else if(k=='hacha'){H(-4,34);L(st,[22,-2],[19,-15],[32,-17],[38,-5],[30,-2]);L(dk,[24,2],[30,2],[28,9])}
else if(k=='machete'){H(-4,11);L(dk,[7,-2],[22,-4],[34,-8],[38,-2],[32,4],[7,3]);box(9,1,22,1,st)}
else if(k=='maza'){H(-4,28);for(let i=0;i<8;i++){const a=i*.785;L(dk,[30+Math.cos(a-.3)*8,Math.sin(a-.3)*8],[30+Math.cos(a)*15,Math.sin(a)*15],[30+Math.cos(a+.3)*8,Math.sin(a+.3)*8])}circ(30,0,9,'#5d6873');circ(27,-3,3,st)}
else if(k=='arco'){C('#7a4a22',4,-6,0,19,1.25);box(0,-18,1,36,'#eee');H(-6,24);L(st,[18,-4],[25,0],[18,4])}
else if(k=='ballesta'){H(-8,30);C(dk,4,6,0,17,1.2);box(12,-16,1,32,'#eee');L(st,[22,-3],[30,0],[22,3])}
else if(k=='honda'){C('#5a3a1c',2,11,0,11,3.1);circ(22,0,5,'#8d8880')}}
function person(f){const L=f.look||(f.id?mk(f.id):CUS),sk=SK[L.sk],jk=CL[L.jk],pn=CL[L.pn],bt=CL[L.bt],hc=HC[L.hc],o=(a,b,c,d,e)=>{ell(a,b,c,d,e);x.stroke()};
x.save();x.translate(f.x,f.y);ell(5,8,17,12,'#0004');x.rotate(f.face);x.scale(1,[.84,1,1.18][L.cp??1]);x.lineWidth=1.5;x.strokeStyle='#17100c';
if(f.dead){x.globalAlpha=Math.max(.3,1-(G.t-f.dead)/25);o(-17,-6,10,4,pn);o(-17,6,10,4,pn);o(-2,0,14,11,jk);o(12,3,8,8,sk);o(16,4,6,8,hc);x.restore();return}
if(f.roll>0)x.rotate(f.roll*25);if(f.hp<40)x.rotate(Math.sin(G.t*5+f.id)*.15);const s=Math.sin(f.walk)*8;
if(inW(f)){x.strokeStyle='#fff9';x.beginPath();x.arc(0,0,19+Math.sin(G.t*6)*3,0,TAU);x.stroke();x.strokeStyle='#17100c'}else for(const[d,y]of[[s,-6],[-s,6]]){o(d*.7-2,y,8,4,pn);o(d+5,y,5.5,4,bt);box(d+7,y-2,1,4,'#fff6')}
if(L.mo||f.cap>6){o(-11,0,7,11,'#6d5a2e');box(-15,-4,7,8,'#4d3f20')}
o(2-s*.6,-14,7,4.5,jk);circ(8-s*.6,-14,3,L.gl?'#26262b':sk);o(0,0,10,15,f.hurt>0?'#fff':jk);ell(4,0,5,5,CL[L.cm??2]);box(-2,-14,2.5,28,'#3a2a18');
ell(-3,-6,4,7,'#fff2');box(-6,-10,13,2.5,'#0006');box(-6,7.5,13,2.5,'#0006');box(5,-1,4,2,'#0006');
if(L.st==1){box(-8,-12,4,24,'#5a4020');box(-9,8,6,6,'#8a6a36')}if(L.st==2){o(2,0,6,9,'#6f7780');box(0,-7,2,14,'#c6ced6')}if(L.st==4){box(-2,-13,2,26,'#e2b65a');circ(5,-7,2,'#e2b65a')}if(L.ac==3)o(3,0,7,11,'#b23a2e');
const w=f.w,q=f.sw>0?1-f.sw/f.sd:0,j=Math.sin(q*Math.PI),slash=['espada','machete','hacha','katana','maza'].includes(w);
x.save();x.rotate(f.sw>0&&slash?(q-.5)*WP[w][3]*1.4:f.sw>0?0:.5);x.translate(f.sw>0&&!slash?(WP[w][4]?-8:18)*j:0,0);if(w=='hacha')x.scale(1+j*.4,1+j*.4);
o(8,4,8,4,jk);circ(15,3,3.5,L.gl?'#26262b':sk);x.translate(14,3);weapon(w);x.restore();
if(f.sw>0&&slash){x.strokeStyle='#fff8';x.lineWidth=6*j;x.beginPath();x.arc(0,0,WP[w][1]*.8,-.9,.9);x.stroke();x.lineWidth=1.5;x.strokeStyle='#17100c'}
circ(1,-9.5,2.5,sk);circ(1,9.5,2.5,sk);o(2,0,9.5,9.5,sk);
if(L.hs==3)box(-9,-3,16,6,hc);else if(L.hs!=7)o(-2,0,8,10,hc);if(L.hs==1)o(3,-6,6,3.5,hc);if(L.hs==2)o(-14,s*.3,8,3.5,hc);
for(const y of[-3.5,3.5]){circ(8,y,2,'#fff');circ(8.7,y,1.2,'#222');box(10,y-2.5,1,L.ey==1?3:5,hc)}box(11,-1.5,1,3,'#7a3b30');if(L.ey==2){circ(7,-6,.8,'#8a4a30');circ(7,6,.8,'#8a4a30')}
if(L.hs==4)o(-8,0,9,12,hc);if(L.hs==5)circ(-10,0,5,hc);if(L.hs==6)for(let i=0;i<7;i++)circ(-2+Math.cos(i)*7,Math.sin(i)*8,4,hc);if(L.ey==3)box(5,-7,7,1.2,'#a33');if(L.ey==4)ell(11,0,2.5,5,hc);if(L.ac==4){x.strokeStyle='#111';for(const y of[-3.5,3.5]){x.beginPath();x.arc(8.5,y,3,0,TAU);x.stroke()}}if(L.ac==5)box(3,-9,2.5,18,'#e24a6a');
if(L.ac==1){o(-1,0,8,9,jk);o(8,0,3,6,jk)}if(L.ac==2){o(-4,0,9,12,jk);ell(-5,0,4,7,'#0003')}x.restore();if(f.pv)return;if(f.blk>0){x.strokeStyle='#9ee6ff';x.lineWidth=3;x.beginPath();x.arc(f.x,f.y,20,0,TAU);x.stroke()}
if(f.hp<40)circ(f.x-12,f.y+((G.t*30+f.id*7)%18),2.5,'#c0291e');if(f.use>0)emo(f.ui,f.x,f.y-42-(.8-f.use)*20,18);
x.fillStyle=f===P?'#ffe08a':P.g&&f.g===P.g?'#8f8':'#fff';x.font='11px Georgia';x.textAlign='center';x.fillText(f.n,f.x,f.y-28);box(f.x-16,f.y-24,32,4,'#0008');box(f.x-16,f.y-24,32*Math.max(0,f.hp)/100,4,'#e5533d')}
function custom(){screen('<h1>Tu competidor</h1><canvas id="pv" width="200" height="200" style="position:static"></canvas><div style="display:flex;flex-wrap:wrap;gap:5px;justify-content:center;max-width:360px">'+Object.entries(OPT).map(([k,[n,v]])=>`<button data-c="${k}" style="min-width:140px">${n}: ${v.length?v[CUS[k]]:CUS[k]+1}</button>`).join('')+'</div>'+btn('menu','Listo'))}
function preview(t){const v=!run&&$('pv');if(!v)return;const m=x;x=v.getContext('2d');x.setTransform(3.3,0,0,3.3,0,0);x.clearRect(0,0,61,61);person({pv:1,id:0,x:30,y:30,face:t/900,walk:t/120,w:'puños',hp:100,cap:6});x=m}
function small(b){x.save();x.translate(b.x,b.y);const w=Math.sin(G.t*18+b.o),c=b.hurt>0?'#fff':null;ell(3,7,11,6,'#0004');x.rotate(b.a||0);
if(b.k=='ardilla'){ell(-13,w*3,9,7,c||'#7a3f1d');ell(-17,w*5,6,5,'#b8743a');for(const y of[-7,7])ell(w*4*Math.sign(y),y,4,2.5,'#4a2511');ell(0,0,10,6.5,c||'#9a5526');circ(10,0,6,c||'#a8602c');for(const y of[-5,5]){ell(8,y,2,4,'#5a2d12');circ(12,y*.45,1.8,'#ff2418')}box(15,-2,3,1.4,'#fff');box(15,.6,3,1.4,'#fff')}
else{x.shadowColor='#3fd0ff';x.shadowBlur=12;for(const y of[-1,1]){ell(2,y*8*(.4+Math.abs(w)*.6),7,9*(.4+Math.abs(w)*.6),c||'#1e7bff',y*.5);ell(-6,y*6,5,6*(.4+Math.abs(w)*.6),'#57d9ff',-y*.4);circ(3,y*7*(.4+Math.abs(w)*.6),2,'#e8fbff')}x.shadowBlur=0;ell(0,0,8,2,'#081426');box(7,-4,5,1,'#081426');box(7,3,5,1,'#081426')}x.restore()}
function mutt(b){if(b.k=='ardilla'||b.k=='mariposa')return small(b);x.save();x.translate(b.x,b.y);ell(4,8,24,13,'#0004');x.rotate(b.a);const s=Math.sin(G.t*12+b.hx),c=b.hurt>0?'#fff':null;
if(b.k=='lobo'){for(const i of[-12,10])for(const j of[-10,10])ell(i+s*5*Math.sign(j),j,5,3,'#2c2826');ell(0,0,20,10,c||'#57504c');ell(-24,s*5,10,4,'#3b3533');circ(20,0,9,c||'#46403d');poly('#222',[18,-6],[14,-15],[24,-8]);poly('#222',[18,6],[14,15],[24,8])}
else if(b.k=='serpiente'){for(let i=9;i>=0;i--)circ(-i*9,Math.sin(G.t*5-i*.8)*9,12-i*.7,c||(i%2?'#3f6b2a':'#8aa53a'));ell(7,0,15,11,c||'#4c7d31');box(20,-1,9+s*4,2,'#e33')}
else{x.strokeStyle='#1d1420';x.lineWidth=4;for(let i=0;i<8;i++){const d=i<4?1:-1,a=(i%4)*14-22+s*(i%2?4:-4);x.beginPath();x.moveTo(a/3,d*10);x.lineTo(a,d*28);x.lineTo(a*1.5,d*40);x.stroke()}ell(-14,0,20,17,c||'#33233b');ell(-16,0,8,6,'#a32b3f');circ(10,0,12,c||'#45304d')}
if(b.k!='serpiente'){circ(b.k=='lobo'?24:17,-3,2,'#f33');circ(b.k=='lobo'?24:17,3,2,'#f33')}x.restore()}
function scenery(vis,focus){const n=G.map;TX||textures();box(0,0,W,W,[TX.hierba,TX.piedra,TX.tierra,TX.hierba,TX.muro][n]);
if(n==0){ell(700,750,600,540,'#0a2a1440');ell(2150,700,480,430,TX.muro);ell(1950,2050,420,360,'#d8c06030')}
if(n==1){for(const a of[600,1400,2150]){box(a-65,0,130,W,'#35383d');box(0,a-65,W,130,'#35383d');for(let i=0;i<W;i+=90){box(a-3,i,6,40,'#c9b458');box(i,a-3,40,6,'#c9b458')}}ell(2350,2350,370,370,'#566b46')}
if(n==2){box(1340,520,120,1750,TX.piedra);box(520,1340,1750,120,TX.piedra);for(const a of[1000,1100,1680])for(const b of[1150,1600]){box(a,b,70,45,'#6b4a2a');for(let i=0;i<5;i++)box(a+i*14,b-14,14,22,i%2?'#a33b2f':'#e8dcc0')}}
for(const g of scatterGrass)if(CFG.q&&vis(g))ell(g.x,g.y,2,7,'#0002',.4);if(n!=3)circ(M,M,340,n==1?TX.piedra:TX.tierra);
if(n==3){FL||flowerSprites();for(const q of flowers)if(vis(q))x.drawImage(FL[q.k],q.x-100,q.y-100)}
for(const o of water)circ(o.x,o.y,o.r+9,n?'#8b8272':'#c9b57c');for(const o of water){circ(o.x,o.y,o.r,TX.agua);if(vis(o))ell(o.x+Math.sin(G.t*2+o.y)*o.r/4,o.y,o.r/4,2,'#fff6')}
if(n==3){box(M-35,M-960,70,120,TX.piedra);box(M-35,M-960,7,120,'#4a443a');box(M+28,M-960,7,120,'#4a443a')}
for(const c of caves){circ(c.x,c.y,c.r+14,'#5b554a');circ(c.x,c.y,c.r,'#24201c')}
for(const h of houses){box(h.x+14,h.y+14,h.w,h.h,'#0004');box(h.x,h.y,h.w,h.h,TX.madera);for(let i=30;i<h.h;i+=30)box(h.x,h.y+i,h.w,2,'#0003');box(h.x+30,h.y+30,50,32,'#5a3b24')}
if(n==4)for(const[a,b,c,d]of hedges){if(!vis({x:a+c/2,y:b+d/2}))continue;box(a+12,b+16,c,d,'#0008');box(a,b,c,d,'#123019');box(a+3,b+2,c-6,d-13,TX.seto)}
else for(const[a,b,c,d]of walls){box(a,b,c,d,TX.muro);box(a,b,c,4,'#fff4');box(a+c/2,b,2,d,'#0005')}
if(n==3){box(M-250,M-220,500,440,'#d9bd84');box(M-235,M-205,470,410,TX.muro);for(let i=0;i<10;i++)for(let j=0;j<9;j++)if((i+j)%2)box(M-225+i*45,M-198+j*44,45,44,'#1fa59a55');FL||flowerSprites();for(const a of[-235,235])for(const b of[-205,205]){circ(M+a,M+b,40,'#8a5a35');x.drawImage(FL[(a>0)+(b>0)*2],M+a-38,M+b-38,76,76)}}else{circ(M,M,170,'#5d6167');circ(M,M,150,'#8a8f96');for(let i=0;i<12;i++){const a=i*TAU/12;circ(M+Math.cos(a)*160,M+Math.sin(a)*160,6,'#ffe9a0')}}x.save();if(n==3){x.translate(M,M);x.scale(1.4,1.4);x.translate(-M,-M)}
const g=x.createLinearGradient(M-130,M-80,M+90,M+60);g.addColorStop(0,n==3?'#8a5a10':'#59636d');g.addColorStop(.45,n==3?'#ffe27a':'#f2f4f5');g.addColorStop(1,['#b8892f','#6f8793','#8a5a35','#c9a64a','#d9c27a'][n]);
x.fillStyle=g;x.beginPath();x.moveTo(M-150,M+75);x.bezierCurveTo(M-130,M-60,M-20,M-135,M+95,M-75);x.lineTo(M+70,M+70);x.bezierCurveTo(M-10,M,M-90,M+10,M-150,M+75);x.fill();
x.strokeStyle='#2b3036';x.lineWidth=4;x.stroke();for(let i=0;i<6;i++){x.beginPath();x.ellipse(M-100+i*33,M+22-i*12+Math.max(0,i-3)*9,8+i*4,18+i*9,-.6+i*.12,1.7,4.6);x.stroke()}
ell(M+84,M,32,78,'#d8dde0',-.25);ell(M+86,M,22,64,'#23211f',-.25);
for(const[a,b,c]of[[-95,70,'#7a5a2c'],[-55,95,'#8a6a36'],[120,55,'#6b4c26'],[105,-105,'#7a5a2c'],[-125,-55,'#5d4320']]){box(M+a,M+b,34,28,c);box(M+a,M+b+12,34,4,'#d9b36a')}
for(const[a,b,c,d]of[[10,100,13,'#a33b2f'],[55,95,9,'#2f6b8f'],[-135,15,11,'#4f7a3a']]){ell(M+a,M+b,c,c*1.3,d);box(M+a-5,M+b-4,10,8,'#0005')}x.restore()}
function roofs(vis,focus){for(const h of houses){x.globalAlpha=inR(focus,h)?.1:.96;const c={edificio:'#4a4e57',castillo:'#54556b',iglesia:'#7b3b33',torre:'#4d5a6b',casa:'#9a5232',molino:'#b3a78c',granero:'#8a3b2e'}[h.k];box(h.x-6,h.y-6,h.w+12,h.h/2+6,c);box(h.x-6,h.y+h.h/2,h.w+12,h.h/2-6,c);box(h.x-6,h.y+h.h/2,h.w+12,h.h/2-6,'#0003');box(h.x-6,h.y-6,h.w+12,h.h,TX.teja);
for(let i=18;i<h.h-12;i+=18)box(h.x,h.y+i,h.w,2,'#0003');box(h.x-6,h.y+h.h/2-3,h.w+12,6,'#0006');if(h.k=='edificio')poly('#222',[h.x+40,h.y+20],[h.x+95,h.y+45],[h.x+60,h.y+90]);else box(h.x+h.w-45,h.y+15,22,22,'#3c332d');if(h.k=='iglesia'){box(h.x+h.w/2-5,h.y+25,10,70,'#eee');box(h.x+h.w/2-25,h.y+42,50,10,'#eee')}x.globalAlpha=1;if(h.k=='molino'){x.save();x.translate(h.x+h.w/2,h.y+h.h/2);x.rotate(G.t*.7);for(let i=0;i<4;i++){x.rotate(Math.PI/2);box(0,-4,150,8,'#5a3d22');box(35,4,110,30,'#efe6cfdd')}circ(0,0,16,'#3d2a18');x.restore()}}}
function draw(){const w=innerWidth,h=innerHeight,focus=view(),z=Math.max(.75,Math.min(1.3,Math.min(w,h*1.4)/600))*(G.vic?1+Math.min(1,G.vic)*.9:1);
const L=P.dead?.08:1;cam.x+=(focus.x-cam.x)*L;cam.y+=(focus.y-cam.y)*L;const cx=cam.x-w/2/z,cy=cam.y-h/2/z;x.setTransform(DPR,0,0,DPR,0,0);x.fillStyle='#10201c';x.fillRect(0,0,w,h);x.save();x.scale(z,z);x.translate(-cx,-cy);
const vis=o=>o.x>cx-120&&o.y>cy-120&&o.x<cx+w/z+120&&o.y<cy+h/z+120;
scenery(vis,focus);for(const q of G.stains||[])if(vis(q))circ(q.x,q.y,q.r,'#a50e19d0');
const up=Math.min(1,1-(G.rise||0)/4);for(const o of G.pods||[])if(vis(o))pod(o,up);
for(const it of G.items)if(vis(it)){ell(it.x,it.y+7,12,5,'#0004');if(WP[it.k]){x.save();x.translate(it.x,it.y);x.rotate(-.7);x.translate(-14,0);weapon(it.k);x.restore()}else emo(IC[it.k],it.x,it.y+Math.sin(G.t*3+it.x)*2,18)}
for(const f of G.f)if(f.dead&&vis(f))person(f);
G.beasts.forEach(mutt);
for(const f of G.f)if(!f.dead&&vis(f)){if(up<1){x.save();x.beginPath();x.arc(f.x,f.y,27,0,TAU);x.clip();x.translate(0,(1-up)*48);f.pv=1;person(f);delete f.pv;x.restore()}else person(f)}
for(const b of bushes)if(vis(b)){x.globalAlpha=.85;circ(b.x-8,b.y,b.r*.7,'#3f6d34');circ(b.x+10,b.y+4,b.r*.7,'#4d7f3c');x.globalAlpha=1}
for(const o of rocks)if(!o.inv&&vis(o)){if(o.st){ell(o.x+8,o.y+10,22,16,'#0006');box(o.x-18,o.y-18,36,36,'#8d877a');box(o.x-13,o.y-13,26,26,'#c9c3b4');ell(o.x,o.y,11,8,'#a9a294');circ(o.x,o.y,6,'#e4dfd2');continue}if(o.car){box(o.x-30,o.y-12,66,36,'#0004');box(o.x-34,o.y-18,66,36,['#8a4436','#46607a','#7d7a5c'][o.x%3|0]);box(o.x-14,o.y-14,30,28,'#1d2730');continue}ell(o.x+10,o.y+10,o.r,o.r*.8,'#0004');circ(o.x,o.y,o.r,TX.muro);x.strokeStyle='#332f2a';x.lineWidth=3;x.stroke();if(G.map==3&&o.r>45)ell(o.x-o.r*.2,o.y-o.r*.3,o.r*.45,o.r*.32,'#eef3f5');ell(o.x-7,o.y-8,o.r*.5,o.r*.35,'#a09a8c')}
for(const s of G.shots){x.save();x.translate(s.x,s.y);x.rotate(s.k=='arrojadizos'?G.t*25:Math.atan2(s.vy,s.vx));if(s.k=='bumeran'){x.rotate(G.t*22);x.translate(-7,0);weapon(s.k)}else if(s.k=='honda')circ(0,0,5,'#8d8880');else if(s.k=='arco'||s.k=='ballesta'){box(-18,-1,30,2,'#c9a06a');poly('#dfe6ea',[12,-4],[21,0],[12,4]);poly('#c23b2e',[-18,0],[-25,-6],[-12,0],[-25,6])}else weapon(s.k);x.restore()}
for(const t of trees)if(vis(t)){x.globalAlpha=D(t,focus)<t.r*1.6?.45:1;ell(t.x+18,t.y+22,t.r*1.3,t.r,'#0004');const z=t.r*3.2;x.drawImage(TS,t.x-z/2+Math.sin(G.t+t.y)*1.5,t.y-z/2,z,z);x.globalAlpha=1}
roofs(vis,focus);
fire(vis,focus);
const S=G.sd;if(S&&S.t<=0){const y=S.y-S.fall*150;ell(S.x,S.y,26,12,'#0005');x.fillStyle='#d6302a';x.beginPath();x.arc(S.x,y-48,42,Math.PI,0);x.fill();x.strokeStyle='#eee';x.lineWidth=1.5;for(const u of[-40,0,40]){x.beginPath();x.moveTo(S.x+u,y-48);x.lineTo(S.x,y);x.stroke()}box(S.x-18,y-8,36,28,'#b98b45');box(S.x-18,y+3,36,5,'#e2b65a')}
for(const e of G.fx){if(e.z){x.strokeStyle='#7fe9ff';x.lineWidth=2.5;x.beginPath();x.moveTo(e.x,e.y);for(let i=1;i<6;i++)x.lineTo(e.x+(e.X-e.x)*i/5+R(-7,7),e.y+(e.Y-e.y)*i/5+R(-7,7));x.stroke()}else if(e.red){circ(e.x,e.y,2+e.l*9,'#d0101f')}else if(e.p){x.strokeStyle='#ffd36b';x.lineWidth=2;x.beginPath();for(let i=0;i<8;i++){const c=Math.cos(i*.785),d=Math.sin(i*.785),q=(.3-e.l)*90;x.moveTo(e.x+c*q,e.y+d*q);x.lineTo(e.x+c*(q+7),e.y+d*(q+7))}x.stroke()}else if(e.bolt){circ(e.x,e.y,60,`rgba(255,250,180,${.15+(1-e.l)*.4})`);if(e.l<.2)emo('⚡',e.x,e.y,80)}else{x.fillStyle='#ffd36b';x.font='bold 16px Georgia';x.fillText('-'+e.s,e.x,e.y)}}
x.strokeStyle='#ff5b3a';x.lineWidth=10;x.beginPath();x.arc(M,M,G.zone,0,TAU);x.stroke();
if(G.map==4)fog(focus);
if(holding&&aim!=null&&!P.dead){P.face=aim;const q=WP[P.w][1]*(WP[P.w][4]?1+charge*.3:1),a=P.x+Math.cos(aim)*q,b=P.y+Math.sin(aim)*q;x.strokeStyle='#fff9';x.lineWidth=2;x.setLineDash([8,8]);x.beginPath();x.moveTo(P.x,P.y);x.lineTo(a,b);x.stroke();x.setLineDash([]);x.beginPath();x.arc(a,b,9,0,TAU);x.stroke()}
if(charge>0&&holding){x.strokeStyle='#ffe08a';x.lineWidth=4;x.beginPath();x.arc(P.x,P.y,22,0,TAU*charge);x.stroke()}x.restore();
const n=night();if(n>0||G.weather=='niebla'){const g=x.createRadialGradient(w/2,h/2,60,w/2,h/2,Math.max(w,h)*.6);const c=G.weather=='niebla'?'200,210,205':'8,14,45';g.addColorStop(0,`rgba(${c},${n*.3})`);g.addColorStop(1,`rgba(${c},${G.weather=='niebla'?.9:n+.2})`);x.fillStyle=g;x.fillRect(0,0,w,h)}
if(G.weather=='lluvia'||G.weather=='tormenta'){x.strokeStyle='#bde0ff77';x.lineWidth=1;x.beginPath();for(let i=0;i<(CFG.q?120:40);i++){const a=(i*97+G.t*250)%w,b=(i*61+G.t*700)%h;x.moveTo(a,b);x.lineTo(a-4,b+14)}x.stroke()}
const m=96,k=m/W,mx=w-m-8,my=8+(parseInt(getComputedStyle($('hud')).top)||0);x.fillStyle='#0009';x.fillRect(mx,my,m,m);
for(const o of water)circ(mx+o.x*k,my+o.y*k,Math.max(1,o.r*k),'#3d8ea6');x.strokeStyle='#ff5b3a';x.lineWidth=1;x.beginPath();x.arc(mx+M*k,my+M*k,G.zone*k,0,TAU);x.stroke();
if(G.drop)emo('📦',mx+G.drop.x*k,my+G.drop.y*k,11);for(const f of alive())if(f===P||(P.g&&f.g===P.g)||P.dead)circ(mx+f.x*k,my+f.y*k,2.5,f===P?'#ffe08a':'#8f8');
x.fillStyle='#fff';x.font='13px Georgia';x.textAlign='right';x.fillText(`Quedan ${alive().length}/${G.f.length}`,w-8,my+m+14);x.fillText(`${night()>.25?'Noche':'Día'}, ${G.weather}`,w-8,my+m+30);
x.textAlign='center';G.log.filter(l=>G.t-l.t<6).forEach((l,i)=>x.fillText(l.s,w/2,my+m+54+i*17,w-16));
if(G.ban&&G.t-G.ban.t<4){box(0,h*.3,w,56,'#1a0705e8');box(0,h*.3,w,3,'#e2b65a');box(0,h*.3+53,w,3,'#e2b65a');x.textAlign='center';x.fillStyle='#ffd98a';x.font='bold 18px Georgia';x.fillText(G.ban.s,w/2,h*.32+28,w-12)}
if(G.sd&&G.sd.t>0){x.fillStyle='#ffd98a';x.font='bold 15px Georgia';x.textAlign='center';x.fillText('🪂 Suministros en '+Math.ceil(G.sd.t)+' s',w/2,h*.24)}
if(G.vic){box(0,0,w,h,'#0006');x.save();x.translate(w/2,h/2);for(let i=0;i<14;i++){x.rotate(TAU/14);x.fillStyle='#ffd45a22';x.beginPath();x.moveTo(0,0);x.lineTo(w,-40+Math.sin(G.vic*2)*9);x.lineTo(w,40);x.fill()}x.restore();for(let i=0;i<90;i++)ell((i*97)%w,(i*53+G.vic*(90+i%7*30))%h,4,7,['#ffd45a','#fff1c1','#b5121f'][i%3],G.vic*4+i);x.textAlign='center';x.fillStyle='#ffd45a';x.font=`bold ${Math.min(52,w/8)*Math.min(1,G.vic)}px Georgia`;x.fillText('¡VICTORIA!',w/2,h*.2);x.fillStyle='#fff';x.font='18px Georgia';x.fillText(P.n=='Tú'?'Has ganado la arena':P.n+' gana la arena',w/2,h*.2+34)}
if(G.rise>0){x.fillStyle='#fff';x.font='bold 18px Georgia';x.textAlign='center';x.fillText('Las plataformas suben…',w/2,h*.28)}else if(G.cd>0){const q=G.cd%1;box(0,0,w,h,'#0005');x.fillStyle=G.cd<4?'#ff6a45':'#ffe08a';x.font=`bold ${90+q*70}px Georgia`;x.fillText(Math.ceil(G.cd),w/2,h*.4);x.font='18px Georgia';x.fillText('Prepárate…',w/2,h*.4+90)}if(G.t>0&&G.t<.6)box(0,0,w,h,`rgba(255,235,190,${.8-G.t*1.3})`);if(G.map==3&&CFG.q)for(let i=0;i<30;i++)ell((i*137+G.t*35)%w,(i*89+G.t*(20+i%5*6))%h,4,2,i%2?'#ffd0dd':'#fff3a0',G.t*2+i);if(joy){circ(joy.x,joy.y,52,'#ffffff22');const k=Math.min(1,52/(Math.hypot(joy.dx,joy.dy)||1));circ(joy.x+joy.dx*k,joy.y+joy.dy*k,24,'#e2b65acc')}}
buildMap(0);const scatterGrass=scatter(1400,M,M,1500,1);
let spec=0,lst=0,MZ=1,hedges=[],last_=-1;const cam={x:1400,y:1400};
function view(){if(!P.dead)return P;let f=G.f[spec];if(!f||f.dead){f=alive().sort((a,b)=>b.kills-a.kills)[0]||P;spec=f.id}return f}
function specUI(){const f=view();return `<div style="width:100%;background:#0d1a16dd;border-radius:10px;padding:5px;font-size:12px;text-align:center"><b>${f.n}</b> · Distrito ${f.id%12+1} · ❤ ${f.hp|0} · ${IC[f.w]||'✊'} ${f.w}<br>Bajas ${f.kills} · Objetos ${f.inv.map(k=>IC[k]).join('')||'—'} · ${G.t|0} s · Aliados ${f.g?alive().filter(o=>o.g===f.g&&o!==f).length:0} · ${f.hp>60?'Sano':f.hp>30?'Herido':'Grave'}</div><button data-v="-1">◀</button><button data-v="l">Lista</button><button data-v="1">▶</button><button data-m="1">Menú</button>`+(lst?'<div style="width:100%;max-height:30vh;overflow:auto;pointer-events:auto">'+alive().map(o=>`<button data-v="i${o.id}">${o.n}</button>`).join('')+'</div>':'')}
function spect(v){if(v=='l')lst^=1;else if(v[0]=='i'){spec=+v.slice(1);lst=0}else{const a=alive(),i=a.indexOf(view());spec=a[(i+ +v+a.length)%a.length].id}hudT=0}
function hud(){if(!$('b0'))$('st').innerHTML=[['❤️','#ff6a4d,#b3141c'],['⚡','#d7ff7a,#3f9b2f'],['🍖','#ffd166,#b86a14'],['💧','#7fe3ff,#1763b8']].map(([i,c],n)=>`<div class="v" id="v${n}">${i}<i><b id="b${n}" style="background:linear-gradient(90deg,${c})"></b></i></div>`).join('')+'<div id="wp"></div><div class="k" id="kc">☠️<span id="kn">0</span><small>BAJAS</small></div>';
const Q=P.dead?view():P;[Q.hp,Q.st,Q.hu,Q.th].forEach((v,n)=>{$('b'+n).style.width=Math.max(0,Math.min(100,v))+'%';$('v'+n).className=v<30?'v low':'v'});$('wp').textContent=`${IC[Q.w]||'✊'} ${Q.w}${WP[Q.w][4]&&Q.w!='bumeran'?' ('+Q.am+')':''}`;if($('kn').textContent!=String(Q.kills)){$('kn').textContent=Q.kills;const k=$('kc');k.className='k';void k.offsetWidth;k.className='k pop'}
const h=P.dead?specUI():slotsUI()+P.inv.map((k,i)=>`<button data-i="${i}">${IC[k]} ${k}</button>`).join('')+`<button disabled>${P.inv.length}/${P.cap}</button>`;
if($('inv').dataset.h!=h){$('inv').innerHTML=h;$('inv').dataset.h=h}$('act').style.display=P.dead?'none':'grid'}
