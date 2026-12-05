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
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
    } else if (interaction.isButton()) {
      if (interaction.customId === "aceptar_reglas") {
        const member = interaction.member;
        const guild = interaction.guild;

        const rolMiembro = guild.roles.cache.find(r => r.name === ROLE_MI_GENTE);
        const rolNivel1 = guild.roles.cache.find(r => r.name === ROLE_FOSIL);

        if (rolMiembro && member.roles.cache.has(rolMiembro.id)) {
          return interaction.reply({ content: "⚠️ Ya aceptaste las reglas.", flags: 64 });
        }

        const botMe = guild.members.me;
        const botHighest = botMe.roles.highest;
        console.log(`🔧 Reglas: bot highest role = "${botHighest.name}" pos=${botHighest.position}, managed=${botHighest.managed}`);
        if (rolMiembro) console.log(`🔧 Reglas: rolMiembro = "${rolMiembro.name}" id=${rolMiembro.id} pos=${rolMiembro.position} managed=${rolMiembro.managed}`);
        if (rolNivel1) console.log(`🔧 Reglas: rolNivel1 = "${rolNivel1.name}" id=${rolNivel1.id} pos=${rolNivel1.position} managed=${rolNivel1.managed}`);
        console.log(`🔧 Reglas: bot perms = admin:${botMe.permissions.has('Administrator')} manageRoles:${botMe.permissions.has('ManageRoles')}`);

        try {
          if (rolMiembro) await member.roles.add(rolMiembro);
          if (rolNivel1 && !member.roles.cache.has(rolNivel1.id)) {
            await member.roles.add(rolNivel1);
          }
        } catch (roleErr) {
          console.error(`🔧 Reglas: fallo asignando rol, code=${roleErr.code}`);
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
  console.log(`🔧 fixRolePositions ${guild.name}: bot highest position = ${botHighest}`);
  const managedNames = [ROLE_MI_GENTE, ROLE_FOSIL];
  try {
    const rolesPorNivelList = require('./utils/roles/rolesPorNivel');
    managedNames.push(...rolesPorNivelList.map(r => r.nombre));
  } catch {}
  const toFixArr = guild.roles.cache
    .filter(r => managedNames.includes(r.name) && !r.managed && r.position >= botHighest)
    .map(r => r)
    .sort((a, b) => b.position - a.position);
  if (toFixArr.length === 0) {
    const allManaged = guild.roles.cache.filter(r => managedNames.includes(r.name));
    console.log(`🔧 Nada que reposicionar. Roles del bot: ${allManaged.map(r => `${r.name}(pos:${r.position}, managed:${r.managed})`).join(', ')}`);
    return;
  }
  try {
    const positions = toFixArr.map((r, idx) => ({ id: r.id, position: Math.max(1, botHighest - 1 - idx) }));
    console.log(`🔧 Reposicionando: ${positions.map(p => `${toFixArr.find(r=>r.id===p.id)?.name} -> pos ${p.position}`).join(', ')}`);
    await guild.roles.setPositions(positions);
    console.log(`✅ Roles reposicionados en ${guild.name}`);
  } catch (err) {
    console.error(`⚠️ No se pudieron reposicionar roles en ${guild.name}:`, err.message);
  }
}

client.once(Events.ClientReady, async () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log(`Guilds: ${client.guilds.cache.map(g => `${g.name} (${g.id})`).join(', ') || 'ninguno'}`);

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
  await checkNewVideo(client).catch(() => {});
  await checkKickStreamAPI(client).catch(() => {});

  setInterval(() => checkNewVideo(client).catch(() => {}), 300_000);
  setInterval(() => checkKickStreamAPI(client).catch(() => {}), 300_000);
});

client.on(Events.GuildCreate, async (guild) => {
  console.log(`📥 Bot agregado a: ${guild.name} (${guild.id})`);
  await ensureServerConfig(guild).catch(err => console.error(`❌ Error creando config para ${guild.name}:`, err.message));
  await syncCommandsToGuild(client, guild.id).catch(err => console.error(`❌ Error registrando comandos en ${guild.name}:`, err.message));
  await fixRolePositions(guild).catch(() => {});
});

client.on(Events.GuildDelete, async (guild) => {
  console.log(`📤 Bot removido de: ${guild.name} (${guild.id})`);
  await ServerConfig.findOneAndUpdate({ guildId: guild.id }, { $set: { active: false } }).catch(() => {});
});

client.on(Events.GuildMemberAdd, async (member) => {
  try { await guildMessageWelcome.execute(member); } catch (err) { console.error("❌ Error en guildMessageWelcome:", err); }
  trackMemberJoin(member).catch(() => {});
});

client.on("messageCreate", async (message) => {
  try { await messageCreateHandler(message); } catch (err) { console.error("❌ Error en messageCreate:", err); }
  trackMessage(message).catch(() => {});
});

client.on(Events.GuildMemberRemove, async (member) => {
  trackMemberLeave(member).catch(() => {});
});

client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  trackVoiceState(oldState, newState).catch(() => {});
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
