# XiaineBot 2.0

Bot de Discord para gestion comunitaria, desarrollado con `discord.js` v14. Incluye sistema de niveles con tarjetas Canvas, notificaciones de YouTube y Kick, mensajes de bienvenida y publicacion de reglas.

## Funcionalidades

- **Sistema de niveles**: XP por mensaje (con cooldown de 60s), subida de nivel automatica, roles por rango y tarjetas generadas con Canvas.
- **Ranking**: Comando `/rank` que muestra el top 10 de usuarios con imagen generada.
- **Comando /nivel**: Muestra la tarjeta de nivel del usuario.
- **Bienvenida**: Imagen personalizada al unirse un nuevo miembro.
- **Reglas**: Publicacion automatica de reglas con boton de aceptacion que asigna roles.
- **YouTube**: Notificacion automatica de nuevos videos cada 5 minutos.
- **Kick**: Notificacion de estado de stream (online/offline) cada 5 minutos.
- **Dashboard web**: Panel de administracion en `http://localhost:3000` para gestionar usuarios, niveles, roles, notificaciones y enviar mensajes.

## Estructura

```
xiaineBot-2.0/
├── index.js                        # Entry point + Express keepalive
├── deploy-commands.js              # Registro de slash commands
├── dashboard/
│   ├── api.js                  # API REST del dashboard
│   └── public/
│       └── index.html          # Frontend SPA del dashboard
├── commands/utility/
│   ├── nivel.js                    # /nivel
│   └── rank.js                     # /rank
├── events/
│   ├── cards/
│   │   ├── generateLevelCard.js    # Tarjeta de nivel (Canvas)
│   │   └── generateRankCard.js     # Tarjeta de ranking (Canvas)
│   ├── guild/
│   │   ├── guildMessageWelcome.js  # Mensaje de bienvenida
│   │   └── messageCreate.js        # Handler de XP por mensaje
│   └── roles/
│       └── asignarRol.js           # Asignacion de roles por nivel
├── models/
│   ├── LastVideo.js                # Ultimo video notificado
│   ├── Levels.js                   # Niveles y XP de usuarios
│   └── StateStream.js              # Estado del stream de Kick
├── script/
│   └── rolEveryone.js              # Asigna roles base al iniciar
├── utils/
│   ├── constants.js                # Constantes centralizadas
│   ├── images/imagesURL.js         # URLs de imagenes (Cloudinary)
│   ├── notifications/
│   │   ├── kickNotification.js     # Polling de Kick API
│   │   ├── sendRules.js            # Publicacion de reglas
│   │   └── youTubeNotification.js  # Polling de YouTube
│   └── roles/rolesPorNivel.js      # Definicion de rangos
└── fonts/                          # Fuentes para Canvas
```

## Configuracion

### Variables de entorno

Crear un archivo `.env` en la raiz del proyecto:

```env
TOKEN=tu_token_del_bot
CLIENT_ID=id_de_la_aplicacion
GUILD_ID=id_del_servidor
MONGODB_URI=tu_uri_de_mongodb

CHANNEL_RULES=id_canal_reglas
CHANNEL_WELCOME=id_canal_bienvenida
CHANNEL_NOT=id_canal_notificaciones
CHANNEL_YT_ID=id_canal_youtube

KICK_USERNAME=nombre_usuario_kick
REGLAS=texto_de_las_reglas
DASHBOARD_KEY=clave_secreta_para_el_dashboard
```

### Instalacion

```bash
npm install
npm run deploy   # Registra los slash commands
npm start        # Inicia el bot
```
