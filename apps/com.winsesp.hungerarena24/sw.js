const C='arena24-v12',F=["./", "index.html", "css/estilos.css", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png", "js/nucleo.js", "js/partida.js", "js/simulacion.js", "js/dibujo.js", "js/interfaz.js", "js/multijugador.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!=C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>e.respondWith(fetch(e.request).catch(()=>caches.match(e.request))));
