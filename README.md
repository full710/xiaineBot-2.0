# 🤖 Discord Bot - Xiaine

Xiaine es un bot personalizado para servidores de Discord, desarrollado con `discord.js`. Está diseñado para facilitar la gestión comunitaria con funciones automáticas como mensajes de bienvenida, publicación de reglas y notificaciones de nuevos videos de YouTube.

---

## 🚀 Funcionalidades principales

### 👋 Mensaje de bienvenida automático  
Cada vez que un nuevo usuario se une al servidor, Xiaine envía un mensaje de bienvenida en el canal `#👋┃bienvenida`, saludando y dando la bienvenida de forma personalizada.

> 📁 Archivo responsable: `events/guildMemberAdd.js`

---

### 📌 Publicación automática de reglas (una sola vez)  
Al iniciar el bot, verifica si el mensaje de reglas ya está publicado en el canal de reglas. Si no existe, publica un embed con las reglas y una imagen personalizada para el servidor.

> 📁 Archivo responsable: `utils/sendRules.js`  
> 🖼️ Imagen usada: `/image/reglas.jpg`

---

### 🔴 Notificación automática de nuevos videos de YouTube  
Cada 5 minutos, el bot consulta el canal de YouTube configurado y, si detecta un nuevo video, publica un mensaje en Discord notificando a los usuarios.

> 📁 Archivo responsable: `utils/notificarNuevoVideo.js`

---

## 🛠 Configuración del entorno

### 1. Archivo `.env`

Crea un archivo `.env` en la raíz del proyecto con las siguientes variables y reemplaza los valores por los tuyos:

```env
TOKEN=tu_token_del_bot_de_discord

YOUTUBE_CHANNEL_ID=ID_del_canal_de_youtube_a_monitorizar

CHANNEL_RULES_ID=ID_del_canal_de_discord_donde_se_publican_las_reglas

CHANNEL_WELCOME_ID=ID_del_canal_de_discord_para_bienvenida

CHANNEL_YOUTUBE_ID=ID_del_canal_de_discord_para_notificaciones_youtube

### 2