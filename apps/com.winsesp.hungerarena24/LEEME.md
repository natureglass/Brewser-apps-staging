# Arena 24
## Probar en una computadora
1. Descomprime la carpeta y abre una terminal dentro.
2. Ejecuta: python -m http.server 8000
3. Abre http://localhost:8000
## Jugar desde el móvil en la misma Wi-Fi
Abre http://IP-DE-TU-PC:8000 (para instalar la app hace falta HTTPS).
## Publicar y compartir
Sube el contenido de la carpeta a un alojamiento estático con HTTPS (Netlify, GitHub Pages) y comparte el enlace.
## Instalar
Android (Chrome): menú > Instalar aplicación. iPhone (Safari): Compartir > Añadir a pantalla de inicio.
## Actualizar
Cambia el nombre de caché en sw.js (arena24-v12) para que los móviles descarguen la versión nueva.
## Notas
Gráficos y sonidos se generan con código, así que no hay archivos de imagen o audio aparte de los iconos. 
## Multijugador (misma Wi-Fi)
1. Instala Node.js en una computadora.
2. En esta carpeta ejecuta: node server.js
3. Abre en cada teléfono la dirección http://IP:8000 que aparece.
4. Uno crea la sala y los demás entran con el código. El anfitrión no debe bloquear la pantalla ni cambiar de aplicación.
Sin computadora: publica la carpeta en Netlify y abre tu sitio (o el APK) en cada teléfono; con internet se conectan entre sí. Desde el enlace de Claude no funciona.
