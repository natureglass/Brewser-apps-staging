"use strict";
// ===== Multijugador =====
let NET=null;const BASE={doAct,use,sel,attack},AV=['🦊','🐺','🦅','🐍','🔥','🌸','⭐','🌙'],room={max:4,pub:1,name:'',cpu:1};
const TOKEN=(()=>{const n=Math.random().toString(36).slice(2);try{const t=sessionStorage.getItem('tk')||n;sessionStorage.setItem('tk',t);return t}catch(e){return n}})();
const tx=o=>NET&&NET.ws.readyState==1&&NET.ws.send(JSON.stringify(o,(k,v)=>typeof v=='number'?Math.round(v*100)/100:v));
const bn=(n,t)=>`<button data-n="${n}">${t}</button>`;
const hello=()=>({name:CUS.nom||'Jugador',look:CUS,av:AV[CUS.av||0]+(/Android|iPhone|iPad/i.test(navigator.userAgent)?' 📱':' 💻'),token:TOKEN,ver:12});
function salas(send){const rooms={},clean=v=>String(v||'').replace(/[<>&"']/g,'').trim().slice(0,20)||'Jugador';
const info=r=>({t:'lobby',code:r.code,room:r.room,max:r.max,players:r.p.map(p=>({id:p.id,name:p.name,look:p.look,av:p.av,ready:p.ready,on:!!p.s}))});
const all=(r,o,skip)=>r.p.forEach(p=>p!==skip&&send(p.s,o));
return s=>{let R=null,me=null;
const gone=bye=>{if(!R)return;const r=R,p=me;R=me=null;if(p.out)return;if(p.id==0){all(r,{t:'closed',why:'El anfitrión cerró la sala'},p);delete rooms[r.code];return}if(r.started&&!bye)p.s=null;else r.p=r.p.filter(a=>a!==p);all(r,info(r));send(r.p[0].s,{t:'left',id:p.id})};
const on=m=>{if(m.t=='ping')return send(s,{t:'pong',ts:m.ts});
if(m.t=='list')return send(s,{t:'list',rooms:Object.values(rooms).filter(r=>r.pub&&!r.started).map(r=>({code:r.code,room:r.room,n:r.p.length,max:r.max}))});
if(m.t=='create'||m.t=='join'){gone(true);let r=rooms[m.code];if(m.t=='create'){let c=m.fix;if(!c)do c=String(1000+Math.random()*9000|0);while(rooms[c]);r=rooms[c]={code:c,room:clean(m.room||'Sala'),max:Math.min(48,Math.max(2,m.max|0)),pub:!!m.pub,ver:m.ver,p:[],next:0}}
if(!r)return send(s,{t:'error',why:'No existe esa sala'});let p=r.p.find(a=>!a.s&&a.token==m.token);
if(r.ver!==m.ver)return send(s,{t:'error',why:'Versiones distintas: recarga el juego en los dos dispositivos'});if(!p){if(r.started||r.p.length>=r.max)return send(s,{t:'error',why:r.started?'La partida ya empezó':'Sala llena'});const base=clean(m.name).slice(0,14);let name=base,n=2;while(r.p.some(a=>a.name.toLowerCase()==name.toLowerCase()))name=base+' '+n++;p={id:r.next++,name,token:m.token,look:m.look,av:clean(m.av)};r.p.push(p)}
p.s=s;R=r;me=p;send(s,{t:'joined',id:p.id,code:r.code,started:r.started});all(r,info(r));if(r.started)send(r.p[0].s,{t:'back',id:p.id});return}
if(!R||me.out)return;
if(m.t=='leave')return gone(true);
if(m.t=='ready'){me.ready=!me.ready;return all(R,info(R))}
if(m.t=='look'){me.look=m.look;return all(R,info(R))}
if(m.t=='in')return me.id&&send(R.p[0].s,{...m,from:me.id});
if(me.id)return;
if(m.t=='kick'){const p=R.p.find(a=>a.id==m.id&&a.id);if(p){p.out=1;send(p.s,{t:'closed',why:m.why||'El anfitrión te expulsó'});R.p=R.p.filter(a=>a!==p);all(R,info(R))}}
if(m.t=='start'){R.started=true;all(R,m)}
if(m.t=='st')all(R,m,me);
if(m.t=='end'){R.started=false;R.p=R.p.filter(a=>a.s);R.p.forEach(p=>p.ready=false);all(R,info(R))}};
return{on,gone}}}
function p2p(){const ID='arena24x-',deliver=o=>w.onmessage&&w.onmessage({data:JSON.stringify(o)}),fail=(why,type)=>deliver({t:'error',why,type});let hub,local,peer,conn;
const seen=new Map();let beat;
function open(code){peer=new Peer(ID+code,peerOpts());peer.on('open',()=>deliver({t:'opened'}));peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect()});peer.on('error',e=>fail('No se pudo abrir la sala. Revisa tu conexión.',e.type));
beat=setInterval(()=>{for(const[c,[h,t]]of seen)if(Date.now()-t>12000){seen.delete(c);h.gone(false);c.close()}},3000);peer.on('connection',c=>{const h=hub({deliver:o=>c.open&&c.send(JSON.stringify(o))});seen.set(c,[h,Date.now()]);c.on('data',d=>{seen.set(c,[h,Date.now()]);h.on(JSON.parse(d))});c.on('close',()=>h.gone(false))})}
const w={readyState:1,send(t){const m=JSON.parse(t);if(conn){conn.open&&conn.send(t);return}
if(m.t=='create'){hub=salas((s,o)=>s&&s.deliver(o));local=hub({deliver:o=>{if(o.t=='joined')open(o.code);deliver(o)}})}
if(local)return local.on(m);if(m.t=='list')return deliver({t:'list',rooms:[]});
if(m.t=='join'){setTimeout(()=>{if(!conn||!conn.open)fail('No se pudo conectar. Comprueba el código o prueba con los dos en la misma Wi-Fi')},15000);peer=new Peer(peerOpts());peer.on('error',e=>fail(e.type=='peer-unavailable'?'No existe esa sala':'No se pudo conectar ('+e.type+')',e.type));beat=setInterval(()=>{conn&&conn.open&&conn.send(JSON.stringify({t:'ping',ts:performance.now()}))},3000);peer.on('open',()=>{conn=peer.connect(ID+m.code,{reliable:true});conn.on('open',()=>conn.send(t));conn.on('data',d=>w.onmessage&&w.onmessage({data:d}));conn.on('close',()=>w.onclose&&w.onclose())})}},
close(){w.readyState=3;clearInterval(beat);w.onmessage=w.onclose=null;local&&local.gone(true);setTimeout(()=>peer&&peer.destroy(),300)}};return w}
function noServer(){NET=null;screen('<h1>Multijugador</h1><p>No se pudo cargar el multijugador. Revisa la conexión a internet.</p>'+btn('menu','Volver'))}
function quit(){if(NET){clearTimeout(NET.timer);const w=NET.ws;NET=null;w.close()}({doAct,use,sel,attack}=BASE)}
function wire(ws){NET={ws,inputs:{},ping:0,t:0,pt:0,new:[],map:0};ws.onclose=()=>{if(NET&&NET.ws===ws){const c=NET.code;quit();screen('<h1>Conexión perdida</h1>'+(c?bn('join:'+c,'Reconectar'):'')+btn('menu','Menú'))}};ws.onmessage=e=>onNet(JSON.parse(e.data))}
const loadPeer=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
function direct(then){loadPeer().then(()=>{wire(p2p());NET.direct=NET.open=1;then()}).catch(noServer)}
function connect(then){if(NET&&NET.open&&NET.ws.readyState==1)return then();let ws;try{ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host)}catch(e){return direct(then)}wire(ws);ws.onopen=()=>{NET.open=1;then()};ws.onerror=()=>{if(NET&&!NET.open){NET=null;direct(then)}}}
const turn=()=>{try{return JSON.parse(localStorage.getItem(KEY+'turn'))}catch(e){return null}};
const ice=()=>{const t=turn();return t&&t.urls?{iceServers:[{urls:'stun:stun.l.google.com:19302'},t]}:null};
const peerOpts=()=>{const c=ice();return c?{config:c}:{}};
const card=(n,i,t,d)=>`<button data-n="${n}" style="width:min(340px,92vw);display:flex;gap:12px;align-items:center;text-align:left"><span style="font-size:30px">${i}</span><span><b>${t}</b><br><small>${d}</small></span></button>`;
const nameBox=()=>'<input id="nick" maxlength="14" placeholder="Tu nombre" value="'+(CUS.nom||'')+'">';
function multiUI(){screen('<h1>Multijugador</h1>'+(/claude/.test(location.hostname)?'<p style="color:#ff9a7a">⚠️ Desde el enlace de Claude no se puede conectar. Abre tu sitio publicado.</p>':'')+nameBox()+card('find','🌍','PARTIDAS PÚBLICAS','Entra automáticamente · mapa al azar · sin CPU')+card('mk','🛠️','CREAR SALA','Tu mapa y tus reglas, con código')+card('jn','🔑','UNIRSE','Entra con el código de un amigo')+card('hostpub','📡','HOSTEAR PARTIDA PÚBLICA','Alojas tú, con reglas públicas')+bn('diag','🩺 Probar conexión')+bn('turnui','Servidor TURN (opcional)')+btn('menu','Volver'))}
const createUI=()=>screen('<h1>🛠️ Crear sala</h1>'+nameBox()+'<input id="rn" maxlength="20" placeholder="Nombre de la sala" value="'+room.name+'">'+bn('max','Máximo: '+room.max)+bn('cpu','CPU: '+(room.cpu?'ACTIVADA':'DESACTIVADA'))+bn('create','Crear sala')+bn('open','Volver'));
const joinUI=()=>screen('<h1>🔑 Unirse</h1>'+nameBox()+'<input id="rc" inputmode="numeric" maxlength="4" placeholder="Código">'+bn('paste','📋 Pegar')+bn('join','Unirse')+bn('open','Volver'));
const turnUI=()=>{const t=turn()||{};screen('<h1>Servidor TURN</h1><p><small>Solo si no conecta entre redes distintas. Basta con que lo configure uno.</small></p><input id="tu" placeholder="turn:servidor:443" value="'+(t.urls||'')+'"><input id="tn" placeholder="Usuario" value="'+(t.username||'')+'"><input id="tc" placeholder="Clave" value="'+(t.credential||'')+'">'+bn('turnsave','Guardar')+bn('open','Volver'))};
async function diagnose(){screen('<h1>Probando…</h1>');const o=[],wait=ms=>new Promise(k=>setTimeout(k,ms));if(/claude/.test(location.hostname))o.push('❌ Enlace de Claude: la red está bloqueada');
try{await loadPeer();o.push('✅ Librería de conexión')}catch(e){o.push('❌ No cargó la librería')}
if(window.Peer){let ok=0;const t=new Peer(peerOpts());t.on('open',()=>ok=1);t.on('error',()=>{});await wait(6000);t.destroy();o.push(ok?'✅ Señalización':'❌ Sin señalización')}
try{const pc=new RTCPeerConnection(ice()||(window.peerjs&&peerjs.util.defaultConfig)||{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}),T=new Set;pc.onicecandidate=e=>e.candidate&&T.add(e.candidate.type);pc.createDataChannel('d');await pc.setLocalDescription(await pc.createOffer());await wait(5000);pc.close();o.push(T.has('srflx')?'✅ STUN':'❌ STUN',T.has('relay')?'✅ TURN: sirve entre redes distintas':'⚠️ Sin TURN: entre redes distintas puede fallar')}catch(e){o.push('❌ WebRTC no disponible')}
screen('<h1>Diagnóstico</h1><p>'+o.join('<br>')+'</p>'+bn('open','Volver'))}
const SLOTS=5;let CDS=30;
function pub(i,host,free){screen('<h1>🌍 '+(host?'Creando partida pública':'Buscando partida')+'…</h1>'+btn('menu','Cancelar'));if(i>SLOTS){if(!host&&free)return pub(free,1);return screen('<h1>No hay huecos ahora</h1>'+btn('menu','Volver'))}
if(NET)quit();direct(()=>{NET.std=1;NET.probe={i,host,free};tx(host?{t:'create',fix:'pub-'+i,room:'Partida pública '+i,max:24,pub:1,...hello()}:{t:'join',code:'pub-'+i,...hello()})})}
function autoCount(){if(!NET||!NET.std||NET.id!=0||NET.playing)return;const L=NET.lob.players,ok=L.filter(p=>p.ready&&p.on).length>=8&&L[0].ready;
if(ok&&!NET.timer){NET.cdEnd=performance.now()+CDS*1000;NET.timer=setTimeout(goPublic,CDS*1000);tx({t:'st',cd:CDS})}else if(!ok&&NET.timer){clearTimeout(NET.timer);NET.timer=NET.cdEnd=0;tx({t:'st',cd:0})}else if(NET.timer)tx({t:'st',cd:(NET.cdEnd-performance.now())/1000})}
function goPublic(){if(!NET||!NET.lob)return;NET.timer=NET.cdEnd=0;const L=NET.lob.players;for(const p of L)if(!p.ready||!p.on)tx({t:'kick',id:p.id,why:'La partida empezó sin ti: no marcaste «Listo»'});NET.lob.players=L.filter(p=>p.ready&&p.on);
const last=+localStorage.getItem(KEY+'lm'),m=pick([0,1,2,4].filter(k=>k!=last));try{localStorage.setItem(KEY+'lm',m)}catch(e){}NET.map=m;hostStart()}
setInterval(()=>{const e=$('cdw');if(e&&NET&&typeof NET.cdEnd=='number')e.textContent=NET.cdEnd?'Empieza en '+Math.max(0,Math.ceil((NET.cdEnd-performance.now())/1000))+' s':'Hacen falta 8 jugadores listos'},300);
function lobby(){const L=NET.lob,h=NET.id==0,S=NET.std||L.room.startsWith('Partida pública');screen(`<h1>${L.room}</h1>`+(S?'<p><b id="cdw">Hacen falta 8 jugadores listos</b><br><small>Mapa: al azar al empezar</small></p>':`<p>Código <b style="font-size:30px">${L.code}</b></p>`)+`<p>👥 ${L.players.length}/${L.max} · quedan ${L.max-L.players.length} · ${NET.ping} ms</p><div style="width:min(340px,92vw);max-height:34vh;overflow:auto">`+L.players.map(p=>`<div style="display:flex;gap:8px;justify-content:space-between;padding:4px 8px;border-bottom:1px solid #fff2"><span>${p.av} ${p.name}${p.id?'':' 👑'}</span><span>${p.on?'🟢':'🔴'} ${p.ready?'✅':'⏳'} ${h&&!S&&p.id?bn('kick:'+p.id,'✖'):''}</span></div>`).join('')+'</div>'+bn('ready','✅ Estoy listo')+(S?'':bn('share','🔗 Compartir enlace')+(h?bn('map','Mapa: '+MAPS[NET.map][0])+bn('cpu','CPU: '+(room.cpu?'ACTIVADA':'DESACTIVADA (mín. 2)'))+bn('start','Iniciar partida'):''))+btn('cus','Apariencia')+bn('leave',h?'Cerrar sala':'Salir'))}
const asClient=()=>{doAct=v=>tx({t:'in',a:'doAct',v});use=(f,v)=>tx({t:'in',a:'use',v});sel=v=>tx({t:'in',a:'sel',v});attack=(f,v,c)=>{f.sw=f.sd=.2;snd('golpe');tx({t:'in',a:'attack',v,c})}};
function hostStart(){const L=NET.lob.players,cpu=NET.std?0:room.cpu;if(!cpu&&L.length<2)return beep(120);NET.playing=true;NET.inputs={};NET.n=0;newGame(NET.map);L.forEach((p,i)=>Object.assign(G.f[i],{h:p.id,n:p.name,look:p.look,slots:G.f[i].slots||['','',''],sel:0,spd:160,str:1}));if(!cpu){G.f.length=L.length;G.pods.length=L.length}tx({t:'start'})}
function hostSend(){const{stains,items,...g}=G;if(NET.n++%5==0)g.items=items;tx({t:'st',g,s:NET.new.splice(0)})}
function hostIn(m){const f=G&&NET.playing&&G.f.find(f=>f.h===m.from);if(!f)return;if(!m.a){NET.inputs[m.from]=m;return}if(f.dead||G.cd>0)return;const h=P;P=f;if(m.a=='attack')attack(f,+m.v,Math.min(1,+m.c||0));else if(m.a=='use')use(f,m.v|0);else if(m.a=='sel')sel(m.v|0);else doAct(m.v);P=h;hudT=0}
function apply(m){const g=m.g,old=NET.seen?G:null;if(!old){MZ=g.mz;buildMap(g.map);start();NET.seen=1}
g.items=g.items||old&&old.items||[];g.stains=(old&&old.stains||[]).concat(m.s).slice(-1200);g.f.forEach((f,i)=>{f.nx=f.x;f.ny=f.y;const o=old&&old.f[i];if(o){f.x=o.x;f.y=o.y}});const mine=g.f.find(f=>f.h===NET.id)||g.f[0];
if(old){if(old.cd>0&&g.cd<=0)snd('boom');else if(g.cd>0&&Math.ceil(g.cd)<Math.ceil(old.cd))beep(330);if(mine.hp<P.hp-3)snd('dolor')}
G=g;P=mine;if(g.over)end(g.f.find(f=>!f.dead))}
function netTick(dt){if(!NET||!NET.playing)return;NET.t-=dt;if((NET.pt-=dt)<0){NET.pt=2;tx({t:'ping',ts:performance.now()})}
if(NET.id==0){if(NET.t<0){NET.t=.09;hostSend()}return}if(!NET.seen)return;
const k=(a,b)=>keys[a]||keys[b]?1:0;let dx=k('d','arrowright')-k('a','arrowleft'),dy=k('s','arrowdown')-k('w','arrowup');if(joy){const on=Math.hypot(joy.dx,joy.dy)>8;dx=on?joy.dx:0;dy=on?joy.dy:0}
if(NET.t<0){NET.t=.05;tx({t:'in',dx,dy})}if(holding)charge=Math.min(1,charge+dt);if(!(G.cd>0)&&!P.dead&&(dx||dy))move(P,dx,dy,160,dt);for(const f of G.f){const q=Math.min(1,dt*(f===P?(dx||dy?2:10):14));f.x+=(f.nx-f.x)*q;f.y+=(f.ny-f.y)*q}}
function onNet(m){
if(m.t=='pong')NET.ping=Math.round(performance.now()-m.ts);
else if(m.t=='list')multiUI(m.rooms);
else if(m.t=='joined'){NET.id=m.id;NET.code=m.code;if(NET.probe&&!NET.probe.host)NET.probe=null;if(m.started){NET.playing=true;asClient()}snd('recoger')}
else if(m.t=='lobby'){const n=NET.lob&&NET.lob.players.length;NET.lob=m;if(n&&n!=m.players.length)snd(m.players.length>n?'recoger':'muro');if(!NET.playing){autoCount();lobby()}}else if(m.t=='opened')NET.probe=null;
else if(m.t=='error'&&NET.probe){const{i,host,free}=NET.probe;quit();if(host)free?pub(1,0,0):pub(i+1,1);else pub(i+1,0,free||(m.type=='peer-unavailable'?i:0))}else if(m.t=='error')screen(`<h1>${m.why}</h1>`+btn('menu','Volver'));
else if(m.t=='closed'){quit();screen(`<h1>${m.why}</h1>`+btn('menu','Menú'))}
else if(m.t=='start'){NET.playing=true;NET.seen=0;if(NET.id)asClient()}
else if(m.t=='in')hostIn(m);
else if(m.t=='left'){const f=G&&G.f.find(f=>f.h===m.id);if(f){f.was=m.id;f.h=null;say(f.n+' se desconectó');snd('muro')}}
else if(m.t=='back'){const f=G&&G.f.find(f=>f.was===m.id);if(f){f.h=m.id;say(f.n+' volvió')}}
else if(m.t=='st'&&NET.id){if(m.cd!=null)NET.cdEnd=m.cd?performance.now()+m.cd*1000:0;else apply(m)}}
document.addEventListener('click',e=>{const b=e.target.closest('button'),n=b&&b.dataset.n;if(!n)return;const[a,v]=n.split(':'),val=id=>{const el=$(id);return el&&typeof el.value=='string'?el.value.replace(/[<>&"']/g,'').trim():null};
if(val('nick')!=null){CUS.nom=val('nick').slice(0,14);put('c',CUS)}if(val('rn')!=null)room.name=val('rn');
if(a=='open'){if(NET)quit();multiUI()}if(a=='mk')createUI();if(a=='jn')joinUI();if(a=='turnui')turnUI();if(a=='diag')diagnose();
if(a=='turnsave'){put('turn',{urls:val('tu'),username:val('tn'),credential:val('tc')});multiUI()}
if(a=='paste'&&navigator.clipboard)navigator.clipboard.readText().then(t=>{$('rc').value=(t.match(/\d{4}/)||[''])[0]}).catch(()=>{});
if(a=='find')pub(1,0,0);if(a=='hostpub')pub(1,1);
if(a=='max'){const T=[2,4,8,12,16,24];room.max=T[(T.indexOf(room.max)+1)%6];createUI()}
if(a=='cpu'){room.cpu^=1;NET&&NET.lob?lobby():createUI()}
if(a=='create')connect(()=>tx({t:'create',room:room.name,max:room.max,pub:0,...hello()}));
if(a=='join'){const code=v||val('rc');if(code)connect(()=>tx({t:'join',code,...hello()}))}
if(a=='share'){const u=location.href.split('#')[0]+'#sala='+NET.code;if(navigator.share)navigator.share({url:u}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(()=>b.textContent='Enlace copiado')}
if(a=='ready')tx({t:'ready'});if(a=='kick')tx({t:'kick',id:+v});if(a=='map'){NET.map=(NET.map+1)%MAPS.length;lobby()}if(a=='start')hostStart();if(a=='leave'){tx({t:'leave'});quit();menu()}});
menu();{const m=location.hash.match(/sala=(\d{4})/);if(m)screen(`<h1>Sala ${m[1]}</h1><input id="nick" maxlength="14" placeholder="Tu nombre" value="${CUS.nom||''}">`+bn('join:'+m[1],'Entrar')+btn('menu','Menú'))}requestAnimationFrame(loop);
