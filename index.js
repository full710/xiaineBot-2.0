const { Client, Events, GatewayIntentBits, Collection, Partials } = require("discord.js");
const mongoose = require("mongoose");
const fs = require("fs");
require("dotenv").config();

const requiredEnvVars = ['TOKEN', 'MONGODB_URI'];
const missing = requiredEnvVars.filter(v => !process.env[v]);
if (missing.length) {
  console.error(`❌ Faltan variables de entorno: ${missing.join(', ')}`);
  process.exit(1);
}

const guildMessageWelcome = require("./events/guild/guildMessageWelcome.js");
const sendRules = require("./utils/notifications/sendRules.js");
const checkNewVideo = require("./utils/notifications/youTubeNotification.js");
const checkKickStreamAPI = require("./utils/notifications/kickNotification.js");
const messageCreateHandler = require("./events/guild/messageCreate.js");
const Level = require('./models/Levels.js');
const ServerConfig = require('./models/ServerConfig.js');
const rolEveryone = require('./script/rolEveryone.js');
const { ROLE_MI_GENTE, ROLE_FOSIL } = require('./utils/constants.js');
const { trackMessage, trackMemberJoin, trackMemberLeave, trackVoiceState } = require('./events/guild/activityTracker.js');
const { startScheduler, stopScheduler } = require('./utils/scheduler/streamScheduler.js');
const { syncCommandsToGuild } = require('./utils/commands/commandSync.js');

mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ Conectado a MongoDB"))
  .catch((err) => console.error("❌ Error al conectar a MongoDB", err));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();

const commandFiles = fs
  .readdirSync("./commands/utility")
  .filter((file) => file.endsWith(".js"));

for (const file of commandFiles) {
  const command = require(`./commands/utility/${file}`);
  if ("data" in command && "execute" in command) {
    client.commands.set(command.data.name, command);
  } else {
    console.warn(`[ADVERTENCIA] El comando ${file} no tiene 'data' o 'execute'`);
  }
}

console.log("Comandos slash registrados:", client.commands.map(cmd => cmd.data.name).join(", "));

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      console.log(`🔍 Slash command: /${interaction.commandName} por ${interaction.user.tag} en ${interaction.guild?.name || 'DM'} (guild: ${interaction.guildId})`);
      const command = client.commands.get(interaction.commandName);
      if (!command) {
        console.log(`⚠️ Comando /${interaction.commandName} no encontrado en client.commands. Registrados: ${client.commands.map(c => c.data.name).join(', ')}`);
        return;
      }
      try {
        await command.execute(interaction);
        console.log(`✅ /${interaction.commandName} ejecutado correctamente`);
      } catch (cmdErr) {
        console.error(`❌ Error ejecutando /${interaction.commandName}:`, cmdErr);
        throw cmdErr;
      }
    } else if (interaction.isButton()) {
      if (interaction.customId === "aceptar_reglas") {
        const member = interaction.member;
        const guild = interaction.guild;

        const rolMiembro = guild.roles.cache.find(r => r.name === ROLE_MI_GENTE);
        const rolNivel1 = guild.roles.cache.find(r => r.name === ROLE_FOSIL);

        if (rolMiembro && member.roles.cache.has(rolMiembro.id)) {
          return interaction.reply({ content: "⚠️ Ya aceptaste las reglas.", flags: 64 });
        }

        try {
          if (rolMiembro) await member.roles.add(rolMiembro);
          if (rolNivel1 && !member.roles.cache.has(rolNivel1.id)) {
            await member.roles.add(rolNivel1);
          }
        } catch (roleErr) {
          console.error(`⚠️ Error asignando rol (code=${roleErr.code}), reintentando...`);
          if (roleErr.code === 50013) {
            await fixRolePositions(guild);
            await guild.members.fetch(client.user.id);
            if (rolMiembro) await member.roles.add(rolMiembro);
            if (rolNivel1 && !member.roles.cache.has(rolNivel1.id)) {
              await member.roles.add(rolNivel1);
            }
          } else {
            throw roleErr;
          }
        }

        const userExist = await Level.findOne({ userId: member.id, guildId: guild.id });
        if (!userExist) {
          const newUser = new Level({ userId: member.id, guildId: guild.id, level: 1, xp: 1 });
          await newUser.save();
        }

        return interaction.reply({
          content: "🙌 ¡Gracias por aceptar las reglas! Se te asignaron los roles **🦖 Mi gente** y **☠️ Fósil**, y comenzás en el nivel 1 con 1 XP.",
          flags: 64,
        });
      }
    }
  } catch (err) {
    console.error("❌ Error en interactionCreate:", err);
    if (interaction.replied || interaction.deferred) {
      try { await interaction.followUp({ content: "❌ Ocurrió un error. Contactá a un admin.", flags: 64 }); } catch {}
    } else {
      try { await interaction.reply({ content: "❌ Ocurrió un error. Contactá a un admin.", flags: 64 }); } catch {}
    }
  }
});

async function ensureServerConfig(guild) {
  let config = await ServerConfig.findOne({ guildId: guild.id });
  if (!config) {
    const isEnvGuild = guild.id === process.env.GUILD_ID;

    const channels = {};
    if (isEnvGuild) {
      const envChannels = {
        rules: process.env.CHANNEL_RULES,
        welcome: process.env.CHANNEL_WELCOME,
        notifications: process.env.CHANNEL_NOT,
      };
      for (const [key, chId] of Object.entries(envChannels)) {
        if (chId && guild.channels.cache.has(chId)) {
          channels[key] = chId;
        } else if (chId) {
          console.warn(`⚠️ Canal env ${key}=${chId} no pertenece a ${guild.name}, ignorado`);
        }
      }
    }

    config = new ServerConfig({
      guildId: guild.id,
      name: guild.name,
      icon: guild.iconURL({ size: 128 }),
      channels,
      integrations: isEnvGuild ? {
        youtubeChannelId: process.env.CHANNEL_YT_ID || null,
        kickUsername: process.env.KICK_USERNAME || null,
      } : {},
      features: isEnvGuild ? {
        youtube: !!process.env.CHANNEL_YT_ID,
        kick: !!process.env.KICK_USERNAME,
      } : {},
    });
    await config.save();
    console.log(`📋 ServerConfig creado para: ${guild.name}`);
  } else {
    config.name = guild.name;
    config.icon = guild.iconURL({ size: 128 });
    config.active = true;
    await config.save();
  }
  return config;
}

async function fixRolePositions(guild) {
  if (!guild.members.me.permissions.has('ManageRoles')) return;
  const botHighest = guild.members.me.roles.highest.position;
  const managedNames = [ROLE_MI_GENTE, ROLE_FOSIL];
  try {
    const rolesPorNivelList = require('./utils/roles/rolesPorNivel');
    managedNames.push(...rolesPorNivelList.map(r => r.nombre));
  } catch (err) { console.error('❌ fixRolePositions: error cargando rolesPorNivel:', err.message); }
  const toFixArr = guild.roles.cache
    .filter(r => managedNames.includes(r.name) && !r.managed && r.position >= botHighest)
    .map(r => r)
    .sort((a, b) => b.position - a.position);
  if (toFixArr.length === 0) return;
  try {
    const positions = toFixArr.map((r, idx) => ({ id: r.id, position: Math.max(1, botHighest - 1 - idx) }));
    await guild.roles.setPositions(positions);
  } catch (err) {
    console.error(`⚠️ No se pudieron reposicionar roles en ${guild.name}:`, err.message);
  }
}

client.once(Events.ClientReady, async () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log(`Guilds: ${client.guilds.cache.map(g => `${g.name} (${g.id})`).join(', ') || 'ninguno'}`);

  try {
    const globalCmds = await client.application.commands.fetch();
    if (globalCmds.size > 0) {
      console.log(`🧹 Limpiando ${globalCmds.size} comando(s) global(es): ${globalCmds.map(c => c.name).join(', ')}`);
      await client.application.commands.set([]);
      console.log(`✅ Comandos globales eliminados`);
    }
  } catch (err) {
    console.error(`⚠️ Error limpiando comandos globales:`, err.message);
  }

  for (const [, guild] of client.guilds.cache) {
    try {
      const config = await ensureServerConfig(guild);

      await syncCommandsToGuild(client, guild.id).catch(err => console.error(`❌ syncCommands ${guild.name}:`, err.message));

      if (config.features?.rules && config.channels?.rules) {
        await sendRules(client, config).catch(err => console.error(`❌ sendRules ${guild.name}:`, err.message));
      }

      await rolEveryone(guild).catch(err => console.error(`❌ rolEveryone ${guild.name}:`, err.message));
      await fixRolePositions(guild).catch(err => console.error(`⚠️ fixRoles ${guild.name}:`, err.message));
    } catch (err) {
      console.error(`❌ Error inicializando ${guild.name}:`, err.message);
    }
  }

  startScheduler(client);
  await checkNewVideo(client).catch(err => console.error('❌ checkNewVideo inicial:', err.message));
  await checkKickStreamAPI(client).catch(err => console.error('❌ checkKickStreamAPI inicial:', err.message));

  setInterval(() => checkNewVideo(client).catch(err => console.error('❌ checkNewVideo intervalo:', err.message)), 300_000);
  setInterval(() => checkKickStreamAPI(client).catch(err => console.error('❌ checkKickStreamAPI intervalo:', err.message)), 300_000);
});

client.on(Events.GuildCreate, async (guild) => {
  console.log(`📥 Bot agregado a: ${guild.name} (${guild.id})`);
  await ensureServerConfig(guild).catch(err => console.error(`❌ Error creando config para ${guild.name}:`, err.message));
  await syncCommandsToGuild(client, guild.id).catch(err => console.error(`❌ Error registrando comandos en ${guild.name}:`, err.message));
  await fixRolePositions(guild).catch(err => console.error(`⚠️ fixRoles ${guild.name}:`, err.message));
});

client.on(Events.GuildDelete, async (guild) => {
  console.log(`📤 Bot removido de: ${guild.name} (${guild.id})`);
  await ServerConfig.findOneAndUpdate({ guildId: guild.id }, { $set: { active: false } }).catch(err => console.error(`❌ Error desactivando config de ${guild.name}:`, err.message));
});

client.on(Events.GuildMemberAdd, async (member) => {
  try { await guildMessageWelcome.execute(member); } catch (err) { console.error("❌ Error en guildMessageWelcome:", err); }
  trackMemberJoin(member).catch(err => console.error('❌ trackMemberJoin:', err.message));
});

client.on("messageCreate", async (message) => {
  try { await messageCreateHandler(message); } catch (err) { console.error("❌ Error en messageCreate:", err); }
  trackMessage(message).catch(err => console.error('❌ trackMessage:', err.message));
});

client.on(Events.GuildMemberRemove, async (member) => {
  trackMemberLeave(member).catch(err => console.error('❌ trackMemberLeave:', err.message));
});

client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  trackVoiceState(oldState, newState).catch(err => console.error('❌ trackVoiceState:', err.message));
});

client.login(process.env.TOKEN).catch(err => {
  console.error("❌ Error al iniciar sesión en Discord:", err);
});

const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Guild-Id');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json());
app.use('/api', require('./dashboard/api')(client));
app.use(express.static(path.join(__dirname, 'dashboard', 'public')));
app.get('/health', (req, res) => res.send('Bot activo'));
app.get('/bot-info', (req, res) => res.json({ avatar: client.user?.displayAvatarURL({ size: 256 }) || null, name: client.user?.username || 'XiaineBot' }));
app.listen(PORT, '0.0.0.0', () => console.log(`Dashboard activo en http://0.0.0.0:${PORT}`));

const shutdown = async (signal) => {
  console.log(`\n${signal} recibido. Cerrando...`);
  stopScheduler();
  client.destroy();
  await mongoose.connection.close();
  process.exit(0);
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => console.error('❌ [UNHANDLED REJECTION]', err));
process.on('uncaughtException', (err) => { console.error('❌ [UNCAUGHT EXCEPTION]', err); process.exit(1); });
client.on('error', (err) => console.error('❌ [DISCORD CLIENT ERROR]', err));
client.on('warn', (msg) => console.warn('⚠️ [DISCORD WARN]', msg));
