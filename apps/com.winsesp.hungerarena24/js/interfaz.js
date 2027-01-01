"use strict";
// ===== Menús =====
function screen(h){document.body.className='menu';run=false;holding=false;joy=null;keys={};$('ov').innerHTML=h;$('ov').style.display='grid'}
const btn=(m,t)=>`<button data-m="${m}">${t}</button>`;
const hist=()=>{try{return JSON.parse(localStorage.getItem(KEY+'h'))||[]}catch(e){return[]}};
function menu(){if(NET){if(NET.lob&&!NET.playing){tx({t:'look',look:CUS});return lobby()}quit()}let s;try{s=localStorage.getItem(KEY)}catch(e){}screen('<h1>Arena 24</h1><p><i>Veinticuatro entran. Uno sale.</i></p>'+btn('maps','⚔️ Jugar')+(s?btn('cont','▶ Continuar'):'')+'<button data-n="open">👥 Multijugador</button>'+btn('cus','🎽 Personalizar')+btn('prof','👤 '+(CUS.nom||'Crear perfil'))+btn('cfg','⚙️ Configuración')+btn('info','❓ Cómo jugar'))}
const config=()=>screen('<h1>Configuración</h1>'+btn('opt','Dificultad: '+['fácil','normal','difícil','extrema'][opt.dif])+btn('vm','Música: '+CFG.m*100+'%')+btn('ve','Efectos: '+CFG.e*100+'%')+btn('q','Gráficos: '+(CFG.q?'altos':'bajos'))+btn('menu','Volver'));
const profile=()=>screen('<h1>Perfil</h1><input id="nm" maxlength="14" placeholder="Tu nombre" value="'+(CUS.nom||'')+'">'+btn('nom','Guardar nombre')+btn('av','Emblema: '+AV[CUS.av||0])+'<p>'+(hist().join('<br>')||'Aún no hay partidas')+'</p>'+btn('menu','Volver'));
let mt=0;function menuBg(t){const w=innerWidth,h=innerHeight,q=t/1000;x.setTransform(DPR,0,0,DPR,0,0);const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1c2c55');g.addColorStop(.55,'#c96a4a');g.addColorStop(1,'#1d3325');box(0,0,w,h,g);circ(w*.72,h*.4,44,'#ffdf9a');
[['#4a3f66',.5,90],['#33394f',.62,70],['#1f3a2e',.74,50]].forEach(([c,y,a],j)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,h);for(let i=0;i<w+80;i+=40)x.lineTo(i,h*y+Math.sin(i*.013+j*2)*a*.5+Math.sin(i*.041+j)*a*.25);x.lineTo(w+80,h);x.fill()});
for(let i=0;i<w+30;i+=34){const b=h*.9+Math.sin(i)*14;poly('#0e1f17',[i-18,h],[i-14,b],[i+Math.sin(q+i)*2,b-60-i%40],[i+14,b],[i+18,h])}
for(let i=0;i<(CFG.q?28:10);i++)circ((i*97+q*12)%w,h*.55+i*53%(h*.4)+Math.sin(q*2+i)*8,1.8,'#ffe68caa');
if(ac&&ac.state=='running'&&t-mt>2600){mt=t;snd(t/2600&1?'música1':'música2')}}
document.addEventListener('pointerdown',()=>{try{ac=ac||new AudioContext();ac.resume()}catch(e){}});
const maps=()=>screen('<h1>Elige la arena</h1>'+MAPS.map(([n,d,i,a,b],k)=>`<button data-map="${k}" style="max-width:320px;background:linear-gradient(${a},${b})"><span style="font-size:36px">${i}</span><br><b>${n}</b><br><small>${d}</small></button>`).join('')+'<button data-map="r">🎲 Mapa aleatorio</button>'+btn('menu','Volver'));
function end(winner){if(winner===P&&G.over&&!NET){G.vic=.01;snd('gloria')}else end0(winner)}
function rndMap(){const k=pick(MAPS.map((_,i)=>i).filter(i=>i!=last_));last_=k;screen(`<h1>${MAPS[k][2]}</h1><h1>${MAPS[k][0]}</h1><p>${MAPS[k][1]}</p>`);setTimeout(()=>newGame(k),2200)}
function end0(winner){if(NET){if(NET.id==0){hostSend();tx({t:'end'})}NET.playing=false;NET.seen=0;({doAct,use,sel,attack}=BASE);return screen(`<h1>${winner===P?'Victoria':'Fin de la partida'}</h1><p>Ganador: ${winner?winner.n:'nadie'} · Tus bajas: ${P.kills}</p>`+btn('menu','Volver a la sala'))}const win=winner===P;if(!G.saved){G.saved=1;try{localStorage.setItem(KEY+'h',JSON.stringify([`${MAPS[G.map][0]}: ${win?'victoria':'derrota'}, ${P.kills} bajas`,...hist()].slice(0,8)))}catch(e){}}if(G.over)try{localStorage.removeItem(KEY)}catch(e){}
screen(`<h1>${win?'Victoria':G.over?'Fin de la arena':'Has caído'}</h1>${G.over?`<p>Ganador: <b>${winner?winner.n:'nadie'}</b> (${winner?winner.kills:0} bajas)</p>`:''}<p>Tu supervivencia: ${((P.dead||G.t)/60|0)} min ${(P.dead||G.t)%60|0} s<br>Eliminaciones: ${P.kills}<br>Objetos recogidos: ${G.found}<br>Puesto: ${win?1:G.f.filter(f=>!f.dead||f.dead>P.dead).length+1} de ${G.f.length}</p>`+(G.over?btn('next','Siguiente partida'):btn('spec','Ver como espectador'))+btn('menu','Menú'))}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;snd('clic');const{m,i,s,map,c,v}=b.dataset;if(v!=null&&P&&P.dead)spect(v);if(map=='r'||m=='next')return rndMap();if(c){const v=OPT[c][1];CUS[c]=(CUS[c]+1)%(v.length||v);if(c=='st')[CUS.jk,CUS.pn,CUS.bt,CUS.ac]=[[0,4,6,0],[4,0,4,1],[6,3,6,0],[3,1,4,0],[5,6,6,3]][CUS.st];try{localStorage.setItem(KEY+'c',JSON.stringify(CUS))}catch(e){}custom()}if(m=='cus')custom();if(m=='av'){CUS.av=((CUS.av||0)+1)%AV.length;put('c',CUS);profile()}if(m=='cred')screen('<h1>Créditos</h1><p>Idea y dirección: tú<br>Programación, dibujo y sonido: creados con Claude</p>'+btn('menu','Volver'));if(m=='cfg')config();if(m=='prof')profile();if(m=='nom'){CUS.nom=$('nm').value.replace(/[<>&"']/g,'').trim().slice(0,14);put('c',CUS);menu()}if(m=='vm'||m=='ve'){const k=m[1];CFG[k]=CFG[k]>=1?0:CFG[k]+.25;put('cfg',CFG);config()}if(m=='q'){CFG.q^=1;put('cfg',CFG);resize();config()}if(s!=null&&run)sel(+s);if(map!=null)newGame(+map);if(m=='drop')doAct('drop');if(m=='maps')maps();if(m=='stats')screen('<h1>Estadísticas</h1><p>'+(hist().join('<br>')||'Aún no hay partidas')+'</p>'+btn('menu','Volver'));
if(i!=null&&run){use(P,+i);hudT=0}
if(m=='new')maps();if(m=='cont'){try{G=JSON.parse(localStorage.getItem(KEY));MZ=G.mz;buildMap(G.map);P=G.f[0];start()}catch(e){maps()}}
if(m=='opt'){opt.dif=CFG.d=(opt.dif+1)%4;put('cfg',CFG);config()}if(m=='spec')start();if(m=='menu'||m=='1'){save();menu()}
if(m=='info')screen('<h1>Cómo jugar</h1><p>Móvil: desliza a la izquierda para moverte. Toca y mantén la mitad derecha para apuntar y suelta para atacar o disparar.<br>PC: WASD, ratón para apuntar y atacar, Espacio esquiva, E recoge, F alianza, 1 a 3 cambia de arma, Q la tira, 4 a 9 usa objetos, Esc menú.<br>Entra en el agua para beber. Los arbustos y cuevas te ocultan.<br>2 maderas = flechas. 1 tela = venda.</p>'+btn('menu','Volver'))});
// ===== Controles =====
let aim=null,aimId=null;
function release(){if(!holding)return;holding=false;if(run&&!P.dead)attack(P,aim??P.face,charge>.3?charge:0);charge=0;aim=aimId=null}
const press=()=>{holding=true;charge=0};
$('act').addEventListener('pointerdown',e=>{const a=e.target.dataset.a;a&&navigator.vibrate&&navigator.vibrate(12);if(a=='atk'){press();aim=null}else doAct(a)});
$('act').addEventListener('pointerup',release);$('act').addEventListener('pointercancel',release);
const mang=()=>Math.atan2(mouse.y-innerHeight/2,mouse.x-innerWidth/2);
cv.addEventListener('pointerdown',e=>{mouse={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);if(e.pointerType=='mouse'||e.clientX>innerWidth/2){aimId=e.pointerId;aim=mang();press()}else joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}});
cv.addEventListener('pointermove',e=>{if(e.pointerId==aimId){mouse={x:e.clientX,y:e.clientY};aim=mang()}if(joy&&e.pointerId==joy.id){joy.dx=e.clientX-joy.x;joy.dy=e.clientY-joy.y}});
const up=e=>{if(joy&&e.pointerId==joy.id)joy=null;if(e.pointerId==aimId)release()};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=1;if(!run)return;if(k==' '){e.preventDefault();doAct('dodge')}if(k=='e')doAct('pick');if(k=='f')doAct('ally');if(k>='1'&&k<='3')sel(k-1);if(k>='4'&&k<='9'){use(P,k-4);hudT=0}if(k=='q')doAct('drop');if(k=='escape'){save();menu()}});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
function resize(){DPR=CFG.q?Math.min(1.5,devicePixelRatio):1;cv.width=innerWidth*DPR;cv.height=innerHeight*DPR;cv.style.width=innerWidth+'px';cv.style.height=innerHeight+'px'}
addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>document.hidden&&save());setInterval(()=>run&&save(),5000);
let last=0;function loop(t){const dt=Math.min(.05,(t-last)/1000);last=t;requestAnimationFrame(loop);preview(t);if(!run)menuBg(t);else if(G){if(!NET||!NET.playing||NET.id==0)update(dt);netTick(dt);if(run)draw();if((hudT-=dt)<0){hudT=.15;hud()}}}
