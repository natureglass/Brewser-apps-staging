"use strict";


// ===== Datos =====
const TAU=Math.PI*2;let W=2800,M=1400;const KEY='arena24v2';
// daño, alcance, recarga, arco, velocidad de proyectil
const WP={puños:[6,38,.45,1.6],bumeran:[24,300,.35,0,520],katana:[28,62,.45,1.9],maza:[42,52,1.15,1.8],tridente:[30,92,.8,.6],ballesta:[40,480,1.4,0,800],honda:[18,320,.7,0,540],cuchillo:[14,44,.3,1.2],espada:[24,64,.55,1.8],lanza:[22,98,.7,.5],hacha:[36,58,1,2.2],machete:[20,54,.4,1.7],arco:[24,430,.9,0,640],arrojadizos:[16,260,.4,0,520],jabalina:[36,330,1.2,0,480]};
const IC={bumeran:'🪃',katana:'🗡️',maza:'🔨',tridente:'🔱',ballesta:'🏹',honda:'🪨',cuchillo:'🔪',espada:'⚔️',lanza:'🔱',hacha:'🪓',machete:'🗡️',arco:'🏹',arrojadizos:'✴️',jabalina:'🥢',comida:'🍎',agua:'💧',venda:'🩹',botiquin:'🧰',mochila:'🎒',madera:'🪵',tela:'🧵',flechas:'📌',cantimplora:'🫙'};
const NAMES='Tú,Nara,Bruno,Ilse,Dario,Vera,Teo,Lumi,Kael,Sira,Odon,Mila,Ruy,Ada,Ciro,Nela,Gael,Iris,Bastián,Noor,Fabio,Zoe,Amaro,Cleo'.split(',');
const PER=['Agresivo','Cauto','Recolector','Traidor','Leal','Experto','Explorador','Cobarde'];
let G,P,opt={dif:1},run=false,keys={},mouse={x:0,y:0},joy=null,charge=0,holding=false,hudT=0;
const $=id=>document.getElementById(id),cv=$('c');let x=cv.getContext('2d');
const R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// ===== Mapas =====
let seed=7;const rn=()=>(seed=seed*16807%2147483647)/2147483647;
const scatter=(n,cx,cy,r,s)=>Array.from({length:n},()=>{const a=rn()*Math.PI*2,d=Math.sqrt(rn())*r;return{x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,r:s*(.7+rn()*.6)}});
let trees,rocks,bushes,water,caves,houses,walls,grid,flowers;
const MAPS=[['El Bosque Primero','Bosque denso, lago, río y cuevas','🌲🏔️🌲','#6f8f4e','#2f5a3a'],['La Ciudad Callada','Calles rotas, autos y edificios con interior','🏚️🚗🏢','#565b61','#252a35'],['La Villa Olvidada','Murallas, castillo, iglesia, pozos y casas','🏰⛪🌳','#8a7f5f','#5a3f34'],['El Valle Florido','48 competidores · praderas de flores, montañas y arroyo','🌸⛰️🌾','#7fae4a','#3f6fae'],['El Laberinto Real','24 competidores · setos, fuentes y pasos ocultos','🌿⛲🏛️','#3c6a42','#1d3326']];
function house(x,y,w,h,k){houses.push({x,y,w,h,k});const g=(w-60)/2;walls.push([x,y,w,12],[x,y,12,h],[x+w-12,y,12,h],[x,y+h-12,g,12],[x+w-g,y+h-12,g,12])}
function buildMap(n){W=n==3?5600:2800;M=W/2;seed=7+n;houses=[];walls=[];const tr=(q,a,b,c)=>scatter(q,a,b,c,28).filter(t=>Math.hypot(t.x-M,t.y-M)>420);
if(n==0){trees=[...tr(190,700,750,520),...tr(60,2000,2150,330),...tr(50,M,M,1350)];rocks=[...scatter(55,2150,700,420,34),...scatter(18,700,2100,320,26)];bushes=[...scatter(40,900,900,600,28),...scatter(40,1800,1800,700,28)];
water=[...scatter(5,850,1880,120,160),...Array.from({length:30},(_,i)=>({x:1500+i*36+Math.sin(i/3)*80,y:150+i*52,r:48}))];caves=[{x:2300,y:480,r:75},{x:2000,y:420,r:60}]}
if(n==1){for(const a of[350,850,1900,2400])for(const b of[350,850,1400,1900,2400])if(!(a>2000&&b>2000))house(a-150+rn()*40,b-130,230+rn()*80,200+rn()*60,'edificio');
rocks=scatter(45,M,M,1200,24).filter(o=>D(o,{x:M,y:M})>420).map(o=>({...o,car:1}));trees=tr(35,2350,2350,330);bushes=scatter(30,2350,2350,350,26);water=[{x:2350,y:2350,r:90}];caves=[{x:1400,y:250,r:80},{x:1400,y:2550,r:80}]}
if(n==2){house(1150,230,500,330,'castillo');house(1850,1150,220,320,'iglesia');for(const[a,b]of[[650,650],[950,650],[1800,650],[650,1000],[650,1650],[650,2000],[1000,1900],[1600,1900],[1950,1850]])house(a,b,190,160,'casa');
for(const a of[470,2230])for(const b of[470,2230])house(a,b,110,110,'torre');for(let i=600;i<2200;i+=200)if(i<1200||i>1500)walls.push([i,490,200,30],[i,2270,200,30],[490,i,30,200],[2270,i,30,200]);
trees=scatter(330,M,M,1400,28).filter(t=>Math.abs(t.x-M)>960||Math.abs(t.y-M)>960);bushes=scatter(30,M,M,1300,24);rocks=scatter(14,M,M,1000,18).filter(o=>D(o,{x:M,y:M})>420);water=[{x:1050,y:1300,r:36},{x:1700,y:1750,r:36},{x:250,y:1400,r:150}];caves=[]}
flowers=[];if(n==3){rocks=scatter(520,M,M,M-20,55).filter(o=>D(o,{x:M,y:M})>M-420);trees=[];for(const[a,b]of[[1300,1500],[4300,1400],[1300,4200],[4200,4300],[2800,4700],[900,2900]])trees.push(...scatter(75,a,b,420,30));
water=[...Array.from({length:90},(_,i)=>({x:500+i*52,y:M-900+Math.sin((i-44)/6)*110,r:40})),...scatter(6,4300,3000,200,170),...scatter(5,1700,3600,160,150)];bushes=scatter(130,M,M,2200,30).filter(o=>D(o,{x:M,y:M})>600);caves=[{x:900,y:1000,r:70},{x:4700,y:4500,r:70},{x:4600,y:900,r:70}];flowers=scatter(430,M,M,2350,1).map((q,i)=>({x:q.x,y:q.y,k:i%6}))}
if(n==4){seed=MZ;hedges=[];trees=[];rocks=[];caves=[];flowers=[];BF={};const N=16,S=175,T=60,seen=new Set([0]),st=[0];LK=Array.from({length:N*N},()=>[]);const link=(a,b)=>{LK[a].push(b);LK[b].push(a)};
while(st.length){const c=st[st.length-1],a=c%N,b=c/N|0,nx=[[1,0],[-1,0],[0,1],[0,-1]].map(([u,v])=>[a+u,b+v]).filter(([u,v])=>u>=0&&v>=0&&u<N&&v<N&&!seen.has(v*N+u));if(!nx.length){st.pop();continue}const[u,v]=nx[rn()*nx.length|0],d=v*N+u;seen.add(d);link(c,d);st.push(d)}
for(let c=0;c<N*N;c++)for(const[d,ver]of[[c+1,1],[c+N,0]]){if(d>=N*N||(ver&&d%N==0)||LK[c].includes(d))continue;const a=c%N,b=c/N|0,H=ver?[(a+1)*S-T/2,b*S-T/2,T,S+T]:[a*S-T/2,(b+1)*S-T/2,S+T,T],k=rn();
if(Math.hypot(H[0]+H[2]/2-M,H[1]+H[3]/2-M)<390||k<.07){link(c,d);continue}hedges.push(H);if(k<.18){link(c,d);const[px,py,w,h]=H,e=(S+T-44)/2;if(ver)walls.push([px,py,w,e],[px,py+h-e,w,e]);else walls.push([px,py,e,h],[px+w-e,py,e,h])}else walls.push(H)}
OC=new Uint8Array(78400);for(const[px,py,w,h]of hedges)for(let i=Math.max(0,px);i<Math.min(2800,px+w);i+=10)for(let j=Math.max(0,py);j<Math.min(2800,py+h);j+=10)OC[(j/10|0)*280+(i/10|0)]=1;
water=[[2,2],[13,2],[2,13],[13,13],[8,2],[8,13]].map(([a,b])=>({x:(a+.5)*S,y:(b+.5)*S,r:36}));bushes=scatter(24,M,M,1200,22);for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;rocks.push({x:M+Math.cos(a)*365,y:M+Math.sin(a)*365,r:17,st:1})}}
rocks.push({x:M-30,y:M,r:45,inv:1},{x:M+45,y:M-15,r:38,inv:1});grid={};for(const s of[...rocks.map(o=>[o.x,o.y,o.r+11]),...trees.map(o=>[o.x,o.y,o.r*.35+11])]){const[a,b,q]=s;for(let i=(a-q)/200|0;i<=(a+q)/200|0;i++)for(let j=(b-q)/200|0;j<=(b+q)/200|0;j++)(grid[i*64+j]||(grid[i*64+j]=[])).push(s)}}
const inW=o=>water.some(w=>D(o,w)<w.r)&&!(G&&G.map==3&&Math.abs(o.x-M)<36&&Math.abs(o.y-M+900)<60);
const inR=(f,h)=>f.x>h.x&&f.x<h.x+h.w&&f.y>h.y&&f.y<h.y+h.h;
const hidden=f=>bushes.some(b=>D(f,b)<b.r)||caves.some(b=>D(f,b)<b.r)||houses.some(h=>inR(f,h));
let ac;function beep(f,d=.15){try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.value=f;g.gain.setValueAtTime(.1,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}}
const CFG={m:.5,e:1,q:navigator.hardwareConcurrency<=4?0:1,d:1};try{Object.assign(CFG,JSON.parse(localStorage.getItem(KEY+'cfg')))}catch(e){}opt.dif=CFG.d;let DPR=1;const put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch(e){}};
const SFX={gloria:'w196 196 .5 .35|w262 262 .5 .35 .45|w330 330 .5 .35 .9|w392 392 1.8 .4 1.35|s131 131 2.8 .5 1.35|n900 100 1.5 .4 1.35',ardilla:'q1800 900 .07 .15|q2100 1000 .07 .15 .1',mariposa:'n9000 4000 .15 .25|q2400 200 .12 .15',bumeran:'n800 3000 .35 .3|s400 700 .35 .1',elev:'w55 170 3.8 .2|n200 900 3.8 .25',katana:'n9000 3000 .12 .5|s2600 1400 .25 .1',maza:'n600 80 .3 1|s90 35 .3 .9',tridente:'n2800 700 .12 .55|q900 300 .12 .1',ballesta:'n4000 400 .1 .6|s300 70 .15 .5',honda:'s200 500 .1 .15|n2000 500 .08 .4',clic:'s700 900 .05 .12',bloqueo:'q1400 700 .12 .25|n6000 3000 .1 .4',música1:'s220 220 2.6 .14|s330 330 2.4 .09|s523 523 1.2 .05 .9',música2:'s175 175 2.6 .14|s262 262 2.4 .09|s440 440 1.2 .05 .9',espada:'n7000 1500 .12 .5|q2200 700 .14 .12',cuchillo:'n8000 4000 .06 .4|w900 300 .07 .15',lanza:'n2500 500 .1 .6|s260 90 .12 .4',hacha:'n1200 150 .22 .9|s110 40 .25 .8',machete:'n4500 900 .11 .55|w500 150 .1 .2',puños:'n700 200 .09 .7|s140 60 .09 .5',arco:'n3000 600 .08 .5|s180 60 .12 .5',arrojadizos:'n6000 3000 .07 .35|q1300 600 .06 .1',jabalina:'n1800 300 .14 .7|s180 60 .16 .5',muro:'n3500 800 .07 .35|q300 200 .05 .1',disparo:'n1500 6000 .12 .2|q420 160 .08 .12',golpe:'n900 3000 .12 .2',esquivar:'n600 3500 .22 .3',dolor:'w220 130 .15 .2',muerte:'s130 35 1.1 1|n500 60 .9 .5',comer:'n2500 1200 .07 .4|n2200 900 .07 .4 .14|n2500 1000 .07 .4 .28',beber:'s300 550 .1 .25|s280 520 .1 .25 .15|s320 600 .1 .25 .3',botiquin:'s520 520 .12 .2|s780 780 .25 .2 .12',vendar:'n1500 4000 .18 .3|n1500 4000 .18 .3 .25',recoger:'s600 900 .08 .2',equipar:'q900 500 .05 .15|n5000 3000 .06 .3 .07',mochila:'n800 2500 .3 .35|s400 300 .1 .15 .3',hierba:'n3500 2000 .05 .12',piedra:'n1800 900 .04 .2|q180 120 .03 .05',madera:'s190 110 .06 .25',tierra:'n600 250 .06 .25',agua:'n1200 3000 .14 .2',lobo:'s320 640 .5 .25|s640 380 .6 .2 .5',serpiente:'n8000 5000 .7 .3',araña:'q150 60 .05 .2|q170 70 .05 .2 .08|q130 50 .05 .2 .16',alarma:'q520 520 .25 .15|q390 390 .25 .15 .28|q520 520 .4 .15 .56',boom:'n1200 40 2.5 1.4|s100 22 2 1.2',lluvia:'n3000 3000 1.1 .07',trueno:'n400 40 1.6 .9',pájaro:'s2200 3100 .09 .06|s2600 2000 .12 .06 .13',ciudad:'n300 500 2 .12|q90 80 .3 .05 .8',campana:'s440 435 2 .1|s880 870 1.2 .05',tensión:'s65 50 .2 .5|s65 50 .2 .35 .24'};
let nb;function snd(k,at){let v=k.startsWith('música')?CFG.m:CFG.e;if(!v)return;if(at&&P){const d=D(at,P);if(d>600)return;v*=1-d/700}
try{ac=ac||new AudioContext();ac.resume();if(!nb){nb=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
for(const l of SFX[k].split('|')){const t=l[0],[a,b,d,g,w=0]=l.slice(1).split(' ').map(Number),T=ac.currentTime+w,vol=ac.createGain();vol.gain.setValueAtTime(g*v*.5,T);vol.gain.exponentialRampToValueAtTime(.001,T+d);vol.connect(ac.destination);let o,q;
if(t=='n'){o=ac.createBufferSource();o.buffer=nb;q=ac.createBiquadFilter();o.connect(q).connect(vol)}else{o=q=ac.createOscillator();o.type={s:'sine',q:'square',w:'sawtooth'}[t];o.connect(vol)}
q.frequency.setValueAtTime(a,T);q.frequency.exponentialRampToValueAtTime(b,T+d);o.start(T);o.stop(T+d)}}catch(e){}}
const fxh=(k,o)=>{snd(k,o);G.fx.push({x:o.x,y:o.y,l:.3,p:1})};
const am={a:2,r:0,t:0,s:0};
function surf(){const m=G.map;return inW(P)?'agua':houses.some(h=>inR(P,h))?'madera':m==1?'piedra':m==2?(Math.abs(P.x-M)<60||Math.abs(P.y-M)<60?'piedra':'tierra'):D(P,{x:2150,y:700})<450?'piedra':D(P,{x:M,y:M})<340?'tierra':'hierba'}
function amb(dt){if((am.a-=dt)<0){am.a=R(3,8);snd(['pájaro','ciudad','campana','pájaro','campana'][G.map])}
if((G.weather=='lluvia'||G.weather=='tormenta')&&(am.r-=dt)<0){am.r=.9;snd('lluvia')}
if(G.beasts.length&&(am.t-=dt)<0){am.t=.8;snd('tensión')}
const n=P.walk/3|0;if(n!=am.s){am.s=n;P.dead||snd(surf())}}
const HC=['#2b1b12','#6b3f1f','#d9a441','#111','#a33b20','#ddd'],SK=['#f1c7a3','#d99a6c','#a86b45','#6e442d'],CL=['#3d5a3a','#28374f','#7a2e2a','#4a4a4a','#8a6b3a','#5b3a6b','#1d1d1d','#b8622c'];
const OPT={st:['Estilo',['Superviviente','Explorador','Combate','Sencilla','Elaborada']],cp:['Complexión',['delgada','media','fuerte']],hs:['Peinado',8],hc:['Cabello',6],sk:['Piel',4],ey:['Rostro',['normal','ceñudo','pecas','cicatriz','barba']],cm:['Camiseta',8],jk:['Chaqueta',8],pn:['Pantalón',8],bt:['Botas',8],gl:['Guantes',['no','sí']],mo:['Mochila',['no','sí']],ac:['Accesorio',['ninguno','gorra','capucha','bufanda','gafas','diadema']]};
const CUS={st:0,hs:1,hc:1,sk:1,ey:0,jk:0,pn:4,bt:6,ac:0,cp:1,cm:2,gl:0,mo:0};try{Object.assign(CUS,JSON.parse(localStorage.getItem(KEY+'c')))}catch(e){}
const mk=i=>({st:i%5,cp:i*7%3,hs:(i*5+(i>>3))%8,hc:(i*3+(i>>2))%6,sk:i*7%4,ey:i*3%5,cm:(i*7+1)%8,jk:i*5%8,pn:(i*3+2)%8,bt:i%2?6:4,ac:i*11%6,gl:i%3?0:1,mo:i%4==1?1:0});
let TX,TS,FL;function flowerSprites(){FL=['#ff3f7f','#ffd21f','#4f7cff','#ffffff','#b453e6','#ff7a1a'].map((c,k,a)=>paint(200,()=>{for(let i=0;i<115;i++){const g=R(0,TAU),d=Math.sqrt(Math.random())*92,u=100+Math.cos(g)*d,v=100+Math.sin(g)*d,q=i%5?c:a[(k+1)%6];ell(u,v+4,2,6,'#2f7a2e',R(-1,1));for(let j=0;j<5;j++)circ(u+Math.cos(j*1.26)*3.5,v+Math.sin(j*1.26)*3.5,2.8,q);circ(u,v,1.8,'#fff2a0')}}))}function paint(size,fn){const c=document.createElement('canvas');c.width=c.height=size;const m=x;x=c.getContext('2d');fn();x=m;return c}
function tex(base,n,fn){return x.createPattern(paint(192,()=>{box(0,0,192,192,base);for(let i=0;i<n;i++)fn(R(0,192),R(0,192),i)}),'repeat')}
function textures(){TX={hierba:tex('#5f8445',900,(a,b,i)=>ell(a,b,1.2,R(3,7),['#3f6a30','#7fa655','#4d7a38'][i%3],R(-.5,.5))),
tierra:tex('#9a8058',700,(a,b,i)=>ell(a,b,R(1,4),R(1,3),['#7c6342','#b59b70','#6b5438'][i%3])),
piedra:tex('#45464a',170,(a,b,i)=>{ell(a,b,12,9,'#35363a',i);ell(a-1,b-1,10,7,['#77797d','#6b6d72','#85878a'][i%3],i)}),
muro:tex('#8f897c',250,(a,b,i)=>box(a,b,R(6,18),R(2,7),['#6f695e','#aaa394'][i%2])),
madera:tex('#8c6a45',300,(a,b,i)=>i<8?box(0,i*24,192,2,'#3d2a18'):box(a,b,R(10,40),1,'#5d4128')),
agua:tex('#367f99',120,(a,b)=>box(a,b,R(6,22),2,'#bfe8f055')),
seto:tex('#2b6338',700,(a,b,i)=>ell(a,b,R(4,8),R(2,4),['#1f4d2a','#3f8249','#5aa55c'][i%3],R(0,3))),teja:tex('#0000',1,()=>{x.strokeStyle='#0007';x.lineWidth=2;for(let j=0;j<192;j+=16)for(let i=0;i<208;i+=16){x.beginPath();x.arc(i+j/16%2*8,j,8,0,Math.PI);x.stroke()}})};
TS=paint(160,()=>{for(const[n,r,z,c,o]of[[60,52,17,'#17331f',0],[60,46,13,'#2b5a37',-3],[80,36,8,'#3f7a45',-8],[70,26,4,'#6aa34f',-13]])for(let i=0;i<n;i++){const a=R(0,TAU),d=Math.sqrt(Math.random())*r;circ(80+o+Math.cos(a)*d,80+o+Math.sin(a)*d,z,c)}})}
// vida, velocidad, vista, alcance, daño, recarga
const MUT={lobo:[45,170,450,30,10,.9],serpiente:[90,100,180,46,20,1.6],araña:[150,75,330,48,16,1.4],ardilla:[16,190,270,18,4,.8],mariposa:[10,100,240,24,3,.9]};
function mutants(){const k=pick(G.map==3?['ardilla','mariposa']:['lobo','serpiente','araña']),a=R(0,TAU),px=M+Math.cos(a)*G.zone*.6,py=M+Math.sin(a)*G.zone*.6;
for(let i=0;i<({lobo:4,ardilla:6,mariposa:10}[k]||2);i++){const bx=px+R(-70,70),by=py+R(-70,70);G.beasts.push({o:R(0,TAU),k,x:bx,y:by,hx:bx,hy:by,hp:MUT[k][0],cd:1,hurt:0,a:0})}
G.ban={s:'⚠ Mutantes liberados: '+k,t:G.t};say('Los Directores liberan mutantes: '+k);snd('alarma');G.mt=R(45,90)*[1.7,1,.65,.45][opt.dif]}
