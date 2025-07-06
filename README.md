# 🤖 Discord Bot - Xiaine

Xiaine es un bot de Discord personalizado para la comunidad, desarrollado con `discord.js`. Incluye utilidades de bienvenida, publicación automática de reglas, notificación de nuevos videos de YouTube y más.

---

## 🚀 Funcionalidades principales

### 👋 Mensaje de bienvenida automático
Cuando un nuevo usuario se une al servidor, Xiaine envía automáticamente un mensaje de bienvenida en el canal `#👋┃bienvenida`.

> 📁 Ubicación del archivo: `events/guildMemberAdd.js`

---

### 📌 Publicación automática de reglas (una sola vez)
Cuando el bot se inicia, verifica si ya hay un mensaje de reglas. Si no, publica un **embed** rojo con las reglas del servidor y una imagen personalizada.

> 📁 Ubicación del archivo: `utils/sendRules.js`  
> 📷 Imagen usada: `/image/reglas.jpg`

---

### 🔴 Notificación de nuevo video en YouTube
El bot revisa cada 5 minutos si hay un nuevo video en el canal de YouTube especificado y lo anuncia automáticamente en un canal de Discord.

> 📁 Ubicación del archivo: `utils/notificarNuevoVideo.js`

---

## 🛠 Configuración del entorno

1. Crear un archivo `.env` con el siguiente contenido:

```env
TOKEN=tu_token_del_bot
YOUTUBE_CHANNEL_ID=tu_id_de_canal
CHANNEL_RULES_ID=ID_del_canal_de_reglas
CHANNEL_WELCOME_ID=ID_del_canal_de_bienvenida
CHANNEL_YOUTUBE_ID=ID_del_canal_de_notificaciones

2. Intalar Dependencias 

npm install

3. Estructura del proyecto

discord-bot-Xiaine/
│
├── events/
│   ├── guildMemberAdd.js
│
├── utils/
│   ├── sendRules.js
│   ├── notificarNuevoVideo.js
│
├── image/
│   └── reglas.jpg
│
├── .env
├── index.js
├── package.json
└── README.md

🧑‍💻 Autor
Desarrollado por @full710