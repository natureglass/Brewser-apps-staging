"use strict";
// ===== Partida =====
function drop(k,x,y){G.items.push({k,x,y})}
function loot(n,cx,cy,r,list){for(const p of scatter(n,cx,cy,r,1))drop(pick(list),p.x,p.y)}
const blocked=p=>walls.some(([a,b,w,h])=>p.x>a-14&&p.x<a+w+14&&p.y>b-14&&p.y<b+h+14)||rocks.some(o=>D(p,o)<o.r+14);
function spawnItems(map){G.pods=G.f.map(f=>({x:f.x,y:f.y}));const mix=a=>a.sort(()=>Math.random()-.5),A=[...mix(['arco','arrojadizos','jabalina','ballesta','honda']).slice(0,2),...mix(['espada','cuchillo','lanza','hacha','machete','katana','maza','tridente']).slice(0,4)],bow=A.includes('arco')||A.includes('ballesta'),q=G.f.length/24;G.ars=A;
const ring=(n,d,l)=>{for(let i=0;i<n;i++){const a=(i+.5)/n*TAU;drop(l[i%l.length],M+Math.cos(a)*d,M+Math.sin(a)*d)}};ring(12*q,80+40*q,A);ring(18*q,140+50*q,['mochila','comida','agua','botiquin','venda',bow?'flechas':'cantimplora']);
for(let a=200;a<W;a+=400)for(let b=200;b<W;b+=400){const d=Math.hypot(a-M,b-M);if(d<500||d>M-150)continue;const wet=water.some(o=>Math.hypot(o.x-a,o.y-b)<300),built=houses.some(h=>Math.hypot(h.x-a,h.y-b)<300),l=Math.random()<(built?.5:.22)?A:wet?['agua','cantimplora']:built?['madera','tela','venda']:['comida','comida','madera','tela','venda','mochila',bow?'flechas':'comida'];
for(let i=0;i<12;i++){const p={x:a+R(-180,180),y:b+R(-180,180)};if(!blocked(p)){drop(pick(l),p.x,p.y);break}}}
for(const c of caves){drop('botiquin',c.x-25,c.y);drop(pick(A),c.x+25,c.y)}}
function newGame(map){MZ=1+Math.random()*1e6|0;buildMap(map);seed=Date.now()%99999+1;
G={mz:MZ,nd:0,dt:R(45,90),map,rise:4,cd:10,mt:R(30,60)*[1.6,1,.7,.5][opt.dif],t:0,f:[],items:[],shots:[],fx:[],beasts:[],log:[],zone:W/2-20,weather:'despejado',wt:35,found:0,over:false};
(map==3?NAMES.concat('Elio,Runa,Mateo,Luz,Iker,Sol,Dante,Yara,Nilo,Kira,Aldo,Maia,Enzo,Lira,Uri,Tala,Joel,Nube,Rafa,Vito,Abril,Ciel,Otto,Pía'.split(',')):NAMES).forEach((n,i,all)=>{const a=i/all.length*TAU,p=PER[i%8];G.f.push({id:i,n,p:i?p:'Tú',col:`hsl(${i*47%360} 55% 50%)`,hair:pick(['#2b1b12','#6b3f1f','#d9a441','#111','#a33b20']),x:M+Math.cos(a)*(map==3?760:300),y:M+Math.sin(a)*(map==3?760:300),face:a+Math.PI,hp:100,hu:100,th:100,st:100,w:'puños',slots:i?null:['','',''],sel:0,mob:1,inv:[],cap:6,am:0,cd:0,hurt:0,sw:0,roll:0,walk:0,g:0,kills:0,dead:0,think:R(0,.4),tx:M,ty:M,spd:i?R(135,165):160,str:i?R(.8,1.15):1})});
spawnItems(map);P=G.f[0];P.n=CUS.nom||'Tú';start();snd('elev')}
let LK=[],BF={},OC=new Uint8Array(78400);
const solid=(a,b)=>a<0||b<0||a>=2800||b>=2800||OC[(b/10|0)*280+(a/10|0)]==1;
function los(a,b){const d=D(a,b);for(let t=12;t<d;t+=12)if(solid(a.x+(b.x-a.x)*t/d,a.y+(b.y-a.y)*t/d))return false;return true}
function path(f){const cl=v=>Math.min(15,Math.max(0,v/175|0)),c=cl(f.y)*16+cl(f.x),g=cl(f.ty)*16+cl(f.tx);if(c==g)return[f.tx,f.ty];let d=BF[g];if(!d){d=BF[g]=Array(256).fill(999);d[g]=0;const q=[g];for(let i=0;i<q.length;i++)for(const n of LK[q[i]])if(d[n]>d[q[i]]+1){d[n]=d[q[i]]+1;q.push(n)}}
const n=LK[c].reduce((a,b)=>d[b]<d[a]?b:a,c),cx=(c%16+.5)*175,cy=((c/16|0)+.5)*175,nx=(n%16+.5)*175,ny=((n/16|0)+.5)*175;return(nx!=cx?Math.abs(f.y-cy):Math.abs(f.x-cx))>14?[cx,cy]:[nx,ny]}
function fog(o){x.beginPath();x.rect(o.x-2000,o.y-2000,4000,4000);for(let i=0;i<=150;i++){const a=i/150*TAU,c=Math.cos(a),s=Math.sin(a);let d=14;while(d<520&&!solid(o.x+c*d,o.y+s*d))d+=9;d+=24;i?x.lineTo(o.x+c*d,o.y+s*d):x.moveTo(o.x+c*d,o.y+s*d)}x.fillStyle='#04100aee';x.fill('evenodd')}
function flame(a,b,z,q){const w=Math.sin(G.t*7+q)*z*.4;for(const[k,c]of[[1,'#d8300cd0'],[.68,'#ff8a12e0'],[.36,'#ffe56a']]){const r=z*k;x.fillStyle=c;x.beginPath();x.moveTo(a-r*.7,b);x.bezierCurveTo(a-r,b-r,a-r*.1,b-r*.8,a+w*k,b-r*(2.1+.35*Math.sin(G.t*11+q)));x.bezierCurveTo(a+r*.3,b-r,a+r,b-r*.9,a+r*.7,b);x.quadraticCurveTo(a,b+r*.6,a-r*.7,b);x.fill()}
const e=(G.t*.9+q*.13)%1;circ(a+w+Math.sin(q*7)*z,b-z*2-e*z*3,1.7,'#ffb347');circ(a-w,b-z*2.5-e*z*4,z*(.3+e*.6),`rgba(45,40,38,${.35*(1-e)})`)}
function fire(vis,o){if(G.fire){x.fillStyle='#ff4a0038';x.beginPath();x.rect(0,0,W,W);x.arc(M,M,G.zone,0,TAU,true);x.fill();for(let a=0;a<TAU;a+=26/G.zone){const p={x:M+Math.cos(a)*(G.zone+10),y:M+Math.sin(a)*(G.zone+10)};if(vis(p)){const k=a*G.zone;circ(p.x,p.y,36,'#ff8c1a2e');flame(p.x,p.y,13+6*Math.sin(k),k)}}
for(let a=((o.x-700)/100|0)*100;a<o.x+700;a+=100)for(let b=((o.y-800)/100|0)*100;b<o.y+800;b+=100){const px=a+b*7%60,py=b+a*3%60;if(Math.hypot(px-M,py-M)>G.zone+70&&!walls.some(([c,d,w,h])=>px>c-8&&px<c+w+8&&py>d-8&&py<d+h+8))flame(px,py,10,a+b)}}
for(const f of G.f){if(f.dead||!vis(f))continue;if(f.burn>0){circ(f.x,f.y,30,'#ff7a1a38');for(let i=0;i<5;i++)flame(f.x+Math.cos(i*1.26+.4)*13,f.y+Math.sin(i*1.26+.4)*12+6,4.5+i%2*2,i*2+f.id)}else if(f.out>0)for(let i=0;i<5;i++)circ(f.x+Math.sin(i*2)*12,f.y-(1.2-f.out)*30-i*4,5+i,`rgba(200,200,200,${f.out*.35})`)}}
function ban(s){G.ban={s,t:G.t};say(s);snd('alarma')}
function stain(x,y,r){const a=G.stains||(G.stains=[]);a.push({x,y,r});if(NET&&NET.id==0&&NET.playing)NET.new.push({x,y,r});if(a.length>1200)a.splice(0,100)}
function start(){document.body.className='';run=true;$('ov').style.display='none';hudT=0}
function say(s){G.log.unshift({s,t:G.t});G.log.length=Math.min(G.log.length,4)}
const alive=()=>G.f.filter(f=>!f.dead);
const save=()=>{try{G&&!NET&&!G.over&&!P.dead&&localStorage.setItem(KEY,JSON.stringify(G))}catch(e){}};
// ===== Combate =====
function attack(f,a,c){const[d,r,cd,arc,v]=WP[f.w];if(G.cd>0||f.cd>0||f.roll>0)return;f.face=a;f.cd=cd;f.sw=f.sd=f.w=='hacha'||f.w=='maza'?.34:.2;snd(v?'disparo':'golpe',f);const dmg=d*f.str*(1+c);
if(f.w=='bumeran'){if(!G.shots.some(t=>t.b&&t.o===f.id)){const T=r*(1+c*.3)/v;G.shots.push({x:f.x,y:f.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:T*3,T:T*2,d:dmg,o:f.id,k:'bumeran',b:1,h:[]});snd('bumeran',f)}return}
if(v){if(f.am>0){f.am--;G.shots.push({x:f.x,y:f.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:r*(1+c*.3)/v,d:dmg,o:f.id,k:f.w});return}}
const reach=v?38:r,hit=v?6:dmg;
for(const t of [...alive(),...G.beasts]){if(t===f||(f.g&&t.g===f.g&&f===P)||D(f,t)>reach+14||(G.map==4&&!los(f,t)))continue;const df=Math.atan2(t.y-f.y,t.x-f.x)-a;if(Math.abs(Math.atan2(Math.sin(df),Math.cos(df)))<(v?1.6:arc)/2+.25){fxh(v?'puños':f.w,t);damage(t,hit,f)}}}
function damage(t,d,s){if(t.dead||t.roll>0)return;if(s&&t.blk>0){d*=.25;snd('bloqueo',t)}t.hp-=d;t.hurt=.3;if(s&&s.id!=null&&t!==P)t.ag=s.id;if(s&&t===P){snd('dolor');navigator.vibrate&&navigator.vibrate(40)}if(s){t.bl=7;stain(t.x+R(-10,10),t.y+R(-10,10),R(3,6))}if(s)for(let i=0;i<(CFG.q?20:8);i++){const a=R(0,TAU),v=R(40,140);G.fx.push({x:t.x,y:t.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:R(.2,.45),red:1})}
if(s)G.fx.push({x:t.x,y:t.y-22,s:Math.round(d),l:.8});
if(s&&s.x){const a=Math.atan2(t.y-s.y,t.x-s.x);t.x+=Math.cos(a)*12;t.y+=Math.sin(a)*12}
if(s&&s.g&&t.g===s.g){t.g=0;say(`${s.n} traicionó a ${t.n}`)}
if(t.hp<=0){if(t.n){t.dead=G.t||1;snd('muerte',t);for(let i=0;i<30;i++)stain(t.x+R(-30,30),t.y+R(-24,24),R(2,i<4?11:6));t.inv.forEach(k=>drop(k,t.x+R(-30,30),t.y+R(-30,30)));for(const k of t.slots||[t.w])k&&k!='puños'&&drop(k,t.x,t.y);if(s&&s.n)s.kills++;say(`Cañonazo: cayó ${t.n}${s?' ante '+(s.n||'una fiera'):''}`)}else G.beasts.splice(G.beasts.indexOf(t),1)}}
// ===== Objetos =====
const isW=k=>k in WP;
function take(f,it){const k=it.k;
if(isW(k)){if(WP[k][4])f.am+=k=='jabalina'?3:10;if(f.slots){let i=f.slots.indexOf(k);if(i<0){i=f.slots.indexOf('');if(i<0){i=f.sel;drop(f.slots[i],f.x+40,f.y)}f.slots[i]=k}f.sel=i}else if(f.w!=k&&f.w!='puños')drop(f.w,f.x+25,f.y);f.w=k}
else if(k=='mochila')f.cap=10;else if(k=='flechas')f.am+=8;
else{if(f.inv.length>=f.cap){if(f===P)say('Inventario lleno');return}f.inv.push(k)}
G.items.splice(G.items.indexOf(it),1);if(f===P){G.found++;snd(k=='mochila'?k:isW(k)?'equipar':'recoger')}}
function use(f,i){const k=f.inv[i],m=f.inv;if(!k)return;f.use=.8;f.ui=IC[k];if(f===P)snd({comida:'comer',agua:'beber',botiquin:'botiquin',venda:'vendar'}[k]||'recoger');
if(k=='comida')f.hu=Math.min(100,f.hu+35);else if(k=='agua'){f.th=Math.min(100,f.th+45);if(f.burn>0)f.out=1.2;f.burn=0}
else if(k=='venda')f.hp=Math.min(100,f.hp+25);else if(k=='botiquin')f.hp=100;
else if(k=='cantimplora'){if(!inW(f))return say('Entra al agua para llenarla');if(m.length<f.cap)m.push('agua');return}
else if(k=='madera'){const j=m.findIndex((v,n)=>v=='madera'&&n!=i);if(j<0)return say('Necesitas 2 maderas para flechas');m.splice(Math.max(i,j),1);m.splice(Math.min(i,j),1);f.am+=8;return say('Fabricaste 8 flechas')}
else if(k=='tela'){m[i]='venda';return say('Fabricaste una venda')}
else return;m.splice(i,1)}
function near(f,r,ok){let b=null,bd=r;for(const it of G.items){const d=D(f,it);if(d<bd&&(!ok||ok(it))){bd=d;b=it}}return b}
function sel(i){snd('equipar');P.sel=i;P.w=P.slots[i]||'puños';P.cd=Math.max(P.cd,.25);hudT=0}
const slotsUI=()=>'<div style="width:100%;display:flex;gap:4px;justify-content:center">'+P.slots.map((k,i)=>`<button data-s="${i}" style="min-width:74px;${i==P.sel?'background:#a8741f;border-color:#fff':''}">${i+1} ${IC[k]||'—'}<br><small>${k||'vacío'}</small></button>`).join('')+'<button data-m="drop">Tirar</button></div>';
function doAct(a){if(!run||P.dead||G.cd>0)return;if(a=='block'){P.blk=1;snd('equipar')}
if(a=='drop'&&P.slots[P.sel]){drop(P.w,P.x+60,P.y);P.slots[P.sel]='';sel(P.sel)}
if(a=='pick'){const it=near(P,55);it&&take(P,it)}
if(a=='dodge'&&P.st>=30){P.st-=30;P.roll=.25;snd('esquivar')}
if(a=='ally'){const o=alive().find(f=>f!==P&&D(f,P)<100);if(!o)return say('Acércate a alguien para aliarte');
if(P.g&&o.g===P.g){o.g=0;say(`Te separaste de ${o.n}`)}else if(Math.random()<{Leal:.9,Cauto:.7,Recolector:.6,Traidor:.85,Agresivo:.25}[o.p]){P.g=P.g||1;o.g=P.g;say(`${o.n} acepta la alianza`)}else say(`${o.n} rechaza tu oferta`)}
hudT=0}
// ===== Inteligencia artificial =====
const power=f=>f.hp*(WP[f.w][0]+10)*f.str;
function think(f){if(f.burn>0){const i=f.inv.indexOf('agua');if(i>=0)use(f,i);else{const w=water.reduce((a,b)=>D(f,a)<D(f,b)?a:b);f.foe=null;f.run=true;const t=Math.hypot(w.x-M,w.y-M)<G.zone?w:{x:M,y:M};f.tx=t.x;f.ty=t.y;return}}
if(Math.hypot(f.x-f.lx,f.y-f.ly)<6&&Math.hypot(f.tx-f.x,f.ty-f.y)>40){f.jit=.8;f.ja=R(0,TAU)}f.lx=f.x;f.ly=f.y;
const b=G.beasts.find(b=>D(f,b)<150);if(b){f.foe=null;f.run=f.hp<50||f.w=='puños';if(!f.run)attack(f,Math.atan2(b.y-f.y,b.x-f.x),0);f.tx=f.run?f.x*2-b.x:b.x;f.ty=f.run?f.y*2-b.y:b.y;return}
if(f.hu<65){const i=f.inv.indexOf('comida');i>=0&&use(f,i)}if(f.th<65){const i=f.inv.indexOf('agua');i>=0&&use(f,i)}
if(f.hp<60){const i=f.inv.findIndex(k=>k=='venda'||k=='botiquin'||k=='tela');i>=0&&use(f,i)}
const see=G.weather=='niebla'?140:night()>.3?200:300;
let e=null,bd=see;for(const o of G.f){if(o===f||o.dead||(f.g&&o.g===f.g))continue;const d=D(f,o);if(d<bd&&(d<70||!hidden(o))&&(G.map!=4||los(f,o))){bd=d;e=o}}
if(e&&!f.g&&!e.g&&e!==P&&f.p!='Agresivo'&&Math.random()<.02){f.g=e.g=f.id+1;say(`${f.n} y ${e.n} se han aliado`);return}
if(f.g&&(alive().length<=4||(f.p=='Traidor'&&alive().length<=10&&Math.random()<.03))){f.g=0;say(`${f.n} abandona su alianza`)}
f.foe=null;f.run=false;const go=(a,b)=>{f.tx=a;f.ty=b};
if(Math.hypot(f.x-M,f.y-M)>G.zone-60)return go(M,M);
if(e){const mine=power(f),near_=G.f.filter(o=>!o.dead&&o!==f&&D(o,f)<150&&!(f.g&&o.g===f.g)).length,sc=mine/(mine+power(e))+({Agresivo:.4,Experto:.2,Traidor:.1,Recolector:-.08,Explorador:-.08,Cauto:-.12,Cobarde:-.3}[f.p]||0)+[-.14,0,.08,.15][opt.dif]+(f.foeL===e.id?.12:0)+(f.ag===e.id?.22:0)-.1*Math.max(0,near_-1);
if(f.hp<(f.p=='Agresivo'?14:24)||sc<.3){f.run=true;f.foeL=null;return go(f.x*2-e.x,f.y*2-e.y)}
if(sc>(G.t<25?.66:.48)&&(G.t>6||f.p=='Agresivo')){f.foe=f.foeL=e.id;return go(e.x,e.y)}}
if(f.th<50){const w=water.reduce((a,b)=>D(f,a)<D(f,b)?a:b);return go(w.x,w.y)}
const it=near(f,f.p=='Recolector'?500:300,i=>isW(i.k)?WP[i.k][0]>WP[f.w][0]:f.inv.length<f.cap&&(i.k!='flechas'||f.w=='arco'));
if(it)return go(it.x,it.y);
if(f.g){const l=G.f.find(o=>o.g===f.g&&!o.dead&&o!==f);if(l&&(l===P||l.id<f.id)&&D(f,l)>70)return go(l.x+R(-50,50),l.y+R(-50,50))}
if(Math.hypot(f.tx-f.x,f.ty-f.y)<40){if(f.p=='Cauto'){const b=pick(bushes);go(b.x,b.y)}else go(M+R(-.7,.7)*G.zone,M+R(-.7,.7)*G.zone)}}
function move(f,dx,dy,sp,dt){const l=Math.hypot(dx,dy);if(!l)return;if(inW(f))sp*=.6;sp*=f.mob;f.x+=dx/l*sp*dt;f.y+=dy/l*sp*dt;f.walk+=dt*11;
for(const[a,b,r]of grid[(f.x/200|0)*64+(f.y/200|0)]||[]){const u=f.x-a,v=f.y-b;if(u<r&&u>-r&&v<r&&v>-r){const d=Math.hypot(u,v);if(d<r&&d){f.x=a+u/d*r;f.y=b+v/d*r}}}
for(const[a,b,c,d]of walls){const nx=Math.max(a,Math.min(f.x,a+c)),ny=Math.max(b,Math.min(f.y,b+d)),l=Math.hypot(f.x-nx,f.y-ny);if(l<11&&l){f.x=nx+(f.x-nx)/l*11;f.y=ny+(f.y-ny)/l*11}}
f.x=Math.max(20,Math.min(W-20,f.x));f.y=Math.max(20,Math.min(W-20,f.y))}
// ===== Eventos =====
const night=()=>Math.max(0,-Math.cos(G.t/150*TAU+.9))*.6;
function events(dt){if(G.map!=3){if(G.t>60){if(!G.fire){G.fire=1;ban('¡EL FUEGO AVANZA!')}G.zone=Math.max(220,G.zone-2.6*dt)}}else if(G.t>180){if(!G.fire){G.fire=1;ban('¡LOS DIRECTORES MODIFICAN LA ARENA! ¡EL FUEGO AVANZA!')}G.zone=Math.max(900,W/2-20-(W/2-920)*(G.t-180)/180);if(G.t>360&&G.fire<2){G.fire=2;ban('CIERRE DE LA ARENA')}}
if(G.drop2===undefined)G.drop2=0;if(!G.sd&&G.nd<2&&(G.dt-=dt)<0){const a=R(0,TAU),q=R(.1,.5)*G.zone;G.sd={t:R(10,15),fall:3,x:M+Math.cos(a)*q,y:M+Math.sin(a)*q};G.nd++;G.dt=R(50,90);ban('¡UN PATROCINADOR HA ENVIADO SUMINISTROS!')}
const S=G.sd;if(S){if(S.t>0)S.t-=dt;else if((S.fall-=dt)<=0){const l=['botiquin','venda','agua','comida','arco','flechas','ballesta'].sort(()=>Math.random()-.5).slice(0,5);l.push(Math.random()<.6?'bumeran':'botiquin');l.forEach((k,i)=>drop(k,S.x+Math.cos(i)*34,S.y+Math.sin(i)*34));G.drop={x:S.x,y:S.y};G.sd=null;snd('maza');say('La caja ha aterrizado')}}
if((G.wt-=dt)<0){G.wt=R(28,45);G.weather=pick(['despejado','lluvia','niebla','tormenta','despejado']);
const e=pick(['ruido','','']);
if(e=='ruido'){say('Se oye un rugido extraño a lo lejos…');beep(70,1)}
else if(e){const a=R(0,TAU),px=M+Math.cos(a)*G.zone*.5,py=M+Math.sin(a)*G.zone*.5;loot(8,px,py,60,['botiquin','comida','agua','arco','espada','flechas']);G.drop={x:px,y:py};say('Cae un envío de suministros (mira el mapa)')}
else say('El tiempo cambia: '+G.weather)}
if(G.weather=='tormenta'&&Math.random()<dt*.8){const o=(Math.random()<.2&&pick(alive()))||{x:R(0,W),y:R(0,W)};G.fx.push({x:o.x,y:o.y,l:1,bolt:true});snd('trueno',o)}}
