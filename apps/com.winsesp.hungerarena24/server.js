const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),os=require('os'),PORT=process.env.PORT||8000;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const web=http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u=='/')u='/index.html';const f=path.join(__dirname,path.normalize(u));
if(!f.startsWith(__dirname+path.sep)||!T[path.extname(f)]||u=='/server.js'){r.writeHead(404);return r.end()}fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':T[path.extname(f)]});r.end(d)})});
const rooms={},clean=v=>String(v||'').replace(/[<>&"']/g,'').trim().slice(0,20)||'Jugador';
function send(s,o){if(!s||s.destroyed)return;const d=Buffer.from(JSON.stringify(o)),n=d.length;let h;if(n<126)h=Buffer.from([129,n]);else if(n<65536)h=Buffer.from([129,126,n>>8,n&255]);else{h=Buffer.alloc(10);h[0]=129;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}s.write(Buffer.concat([h,d]))}
const info=r=>({t:'lobby',code:r.code,room:r.room,max:r.max,players:r.p.map(p=>({id:p.id,name:p.name,look:p.look,av:p.av,ready:p.ready,on:!!p.s}))});
const all=(r,o,skip)=>r.p.forEach(p=>p!==skip&&send(p.s,o));
web.on('upgrade',(q,s)=>{const k=crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+k+'\r\n\r\n');s.setNoDelay();let R=null,me=null,buf=Buffer.alloc(0);
const gone=bye=>{if(!R)return;const r=R,p=me;R=me=null;if(p.out)return;if(p.id==0){all(r,{t:'closed',why:'El anfitrión cerró la sala'},p);delete rooms[r.code];return}if(r.started&&!bye)p.s=null;else r.p=r.p.filter(a=>a!==p);all(r,info(r));send(r.p[0].s,{t:'left',id:p.id})};
const on=m=>{if(m.t=='ping')return send(s,{t:'pong',ts:m.ts});
if(m.t=='list')return send(s,{t:'list',rooms:Object.values(rooms).filter(r=>r.pub&&!r.started).map(r=>({code:r.code,room:r.room,n:r.p.length,max:r.max}))});
if(m.t=='create'||m.t=='join'){gone(true);let r=rooms[m.code];if(m.t=='create'){let c=m.fix;if(!c)do c=String(crypto.randomInt(1000,10000));while(rooms[c]);r=rooms[c]={v:m.v,code:c,room:clean(m.room||'Sala'),max:Math.min(48,Math.max(2,m.max|0)),pub:!!m.pub,ver:m.ver,p:[],next:0}}
if(!r)return send(s,{t:'error',why:'No existe esa sala'});if(m.t=='join'&&m.v!=r.v)return send(s,{t:'error',why:'Versiones distintas del juego: recarguen los dos.'});let p=r.p.find(a=>!a.s&&a.token==m.token);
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
s.on('data',c=>{buf=Buffer.concat([buf,c]);if(buf.length>2e6)return s.destroy();while(buf.length>5){const op=buf[0]&15;let n=buf[1]&127,o=2;if(n==126){n=buf.readUInt16BE(2);o=4}else if(n==127){if(buf.length<10)break;n=Number(buf.readBigUInt64BE(2));o=10}
if(buf.length<o+4+n)break;const k=buf.subarray(o,o+4),d=Buffer.from(buf.subarray(o+4,o+4+n));for(let i=0;i<n;i++)d[i]^=k[i&3];buf=buf.subarray(o+4+n);if(op==8)return s.end();if(op==1)try{on(JSON.parse(d))}catch(e){console.error(e.message)}}});
s.on('close',()=>gone(false));s.on('error',()=>{})});
web.listen(PORT,()=>{console.log('Arena 24 lista. Abre en cada teléfono:');Object.values(os.networkInterfaces()).flat().filter(i=>i.family=='IPv4'&&!i.internal).forEach(i=>console.log(`  http://${i.address}:${PORT}`));console.log(`  En esta PC: http://localhost:${PORT}`)});
