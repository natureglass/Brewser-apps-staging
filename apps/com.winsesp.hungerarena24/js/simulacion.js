"use strict";
// ===== Bucle =====
function update(dt){if(G.vic){document.body.className='menu';P.face+=dt*3;if((G.vic+=dt)>4.5)end0(P);return}if(G.rise>0){G.rise-=dt;return}if(G.cd>0){const n=Math.ceil(G.cd);G.cd-=dt;if(Math.ceil(G.cd)<n)G.cd>0?beep(330):snd('boom');return}if((G.mt-=dt)<0)mutants();amb(dt);G.t+=dt;events(dt);
for(const f of alive()){f.cd-=dt;f.hurt-=dt;f.sw-=dt;f.roll-=dt;
f.hu=Math.max(0,f.hu-dt*.45);f.th=Math.max(0,f.th-dt*(G.weather=='lluvia'?.2:.65));f.st=Math.min(100,f.st+dt*(f.hu>25?18:7));f.use-=dt;f.blk-=dt;f.out-=dt;if((f.bl-=dt)>0&&(f.dr=(f.dr||0)-dt)<0){f.dr=.16;stain(f.x+R(-8,8),f.y+R(-8,8),R(2,4))}f.mob+=((f.hp>70?1:f.hp>40?.78:.52)-f.mob)*dt*.5;
if(inW(f))f.th=Math.min(100,f.th+25*dt);
if(!f.hu)f.hp-=dt*1.2;if(!f.th)f.hp-=dt*2;if(f.hu>60&&f.th>60)f.hp=Math.min(100,f.hp+dt*.5);
const out=Math.hypot(f.x-M,f.y-M)>G.zone;{if(out&&G.fire)f.burn=Math.min(12,(f.burn||0)+dt);if(f.burn>0){if(inW(f)&&!out){f.burn=0;f.out=1.2;snd('agua',f)}else f.hp-=dt*(2+f.burn*.6)}if(G.map==3&&G.t>360)f.hp-=dt*3}
if(f.hp<=0){damage(Object.assign(f,{roll:0}),1);continue}
if(f===P){let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);if(joy){dx=joy.dx;dy=joy.dy;if(Math.hypot(dx,dy)<8)dx=dy=0}
if(dx||dy)P.face=Math.atan2(dy,dx);move(P,dx,dy,P.roll>0?480:holding?90:P.spd,dt);if(holding)charge=Math.min(1,charge+dt);continue}
if(NET&&f.h!=null){const i=NET.inputs[f.h];if(i){if(i.dx||i.dy)f.face=Math.atan2(i.dy,i.dx);move(f,i.dx,i.dy,f.roll>0?480:f.spd,dt)}continue}
if((f.think-=dt)<0){f.think=D(f,P)>900?.7:[.55,.35,.27,.2][opt.dif];think(f)}
const e=f.foe!=null&&G.f[f.foe];
if(e&&!e.dead){const d=D(f,e),w=WP[f.w],rg=w[4]&&(f.am||f.w=='bumeran')?w[1]*.8:w[4]?34:w[1];f.tx=e.x;f.ty=e.y;
if(d<rg&&(G.map!=4||los(f,e))){if(f.cd<=0){attack(f,Math.atan2(e.y-f.y,e.x-f.x)+R(-1,1)*[.35,.18,.1,.06][opt.dif],Math.random()<.15?.6:0);f.cd*=[2.4,1.8,1.4,1.15][opt.dif]}if(e.sw>0&&f.st>40&&Math.random()<dt*3){f.st-=30;f.roll=.2}continue}}
if((f.jit-=dt)>0)move(f,Math.cos(f.ja),Math.sin(f.ja),f.spd,dt);else if(Math.hypot(f.tx-f.x,f.ty-f.y)>14){const[gx,gy]=G.map==4?path(f):[f.tx,f.ty];move(f,gx-f.x+(G.map==4?0:f.id%2?20:-20),gy-f.y,f.spd*(f.roll>0?2.5:f.run?1.1:.8),dt)}
const it=near(f,26,i=>!isW(i.k)||WP[i.k][0]>WP[f.w][0]);it&&take(f,it)}
const B=alive();for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j],u=b.x-a.x,v=b.y-a.y;if(u<22&&u>-22&&v<22&&v>-22){const d=Math.hypot(u,v);if(d&&d<22){const k=(22-d)/d/2;a.x-=u*k;a.y-=v*k;b.x+=u*k;b.y+=v*k}}}
if(G.fx.length>220)G.fx.splice(0,G.fx.length-220);
for(const b of G.beasts){const[,sp,see,reach,dmg,cd]=MUT[b.k];b.cd-=dt;b.hurt-=dt;let t=null,bd=see;for(const f of alive()){const d=D(f,b);if(d<bd){bd=d;t=f}}
if(b.k=='serpiente'&&t&&Math.hypot(t.x-b.hx,t.y-b.hy)>220)t=null;const T=t||{x:b.hx,y:b.hy},q=b.o+G.t*(b.k=='mariposa'?3:.5),mm=b.k=='mariposa'?22:b.k=='ardilla'?16:0,g={x:T.x+Math.cos(q)*mm,y:T.y+Math.sin(q)*mm},d=D(b,g),v=sp*(b.k=='araña'&&t&&d<140&&b.cd<.3?3:1);
if(d>(t?reach-6:8)){b.a=Math.atan2(g.y-b.y,g.x-b.x);b.x+=Math.cos(b.a)*v*dt;b.y+=Math.sin(b.a)*v*dt}
if(t&&D(b,t)<reach+mm&&b.cd<=0){if(b.k=='mariposa')G.fx.push({x:b.x,y:b.y,X:t.x,Y:t.y,l:.25,z:1});b.cd=cd;snd(b.k,b);damage(t,dmg,{n:'',kills:0});if(b.k=='araña')t.mob=.4}}
const live=alive().concat(G.beasts);for(const s of G.shots){s.l-=dt;const o=G.f[s.o];for(let k=0;k<4&&s.l>0;k++){if(s.b&&s.l<s.T){const a=Math.atan2(o.y-s.y,o.x-s.x);s.vx=Math.cos(a)*520;s.vy=Math.sin(a)*520;s.back=1;if(o.dead||D(s,o)<20){s.l=0;break}}s.x+=s.vx*dt/4;s.y+=s.vy*dt/4;
const t=live.find(t=>t.id!==s.o&&!t.dead&&D(s,t)<17&&!(s.h&&s.h.includes(t.id??t)));if(t){fxh(s.k,t);damage(t,s.d,o);if(s.b)s.h.push(t.id??t);else s.l=0}else if(!s.back&&(rocks.some(r=>D(s,r)<r.r)||walls.some(([a,b,w,h])=>inR(s,{x:a,y:b,w,h}))||trees.some(t=>D(s,t)<t.r*.35))){fxh('muro',s);if(s.b)s.l=s.T-.001;else s.l=0}}}
G.shots=G.shots.filter(s=>s.l>0);
for(const e of G.fx){e.l-=dt;if(e.bolt){if(e.l<=0)for(const f of alive())if(D(f,e)<60)damage(f,30)}else if(e.red){e.x+=e.vx*dt;e.y+=e.vy*dt}else if(!e.p&&!e.z)e.y-=25*dt}
G.fx=G.fx.filter(e=>e.l>0);
if(!G.over){const a=alive();if(a.length<=1){G.over=true;end(a[0])}else if(P.dead&&!G.seen&&!NET){G.seen=true;end()}}}
