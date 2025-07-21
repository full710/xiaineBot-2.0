const { Client, Events, GatewayIntentBits, Collection } = require("discord.js");
const mongoose = require("mongoose");
const fs = require("fs");
require("dotenv").config();

const guildMessageWelcome = require("./events/guild/guildMessajeWelcome.js");
const sendRules = require("./utils/notifications/sendRules.js");
const checkNewVideo = require("./utils/notifications/youTubeNotification.js");
const checkKickStreamAPI = require("./utils/notifications/kickNotification.js");
const Level = require('./models/Levels.js');
const rolEveryone = require('./script/rolEveryone.js')

// Conexión a MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ Conectado a MongoDB"))
  .catch((err) => console.error("❌ Error al conectar a MongoDB", err));

// Crear cliente Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();

// Cargar comandos slash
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

// Manejador unificado de interacciones
client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      // Ejecutar comando y manejar posibles errores
      await command.execute(interaction);
      // Se asume que cada comando responde por sí solo (si no, habría que agregar chequeos similares)
    } else if (interaction.isButton()) {
      if (interaction.customId === "aceptar_reglas") {
        const member = interaction.member;
        const guild = interaction.guild;

        const rolMiembro = guild.roles.cache.find(r => r.name === "🦖 Mi gente");
        const rolNivel1 = guild.roles.cache.find(r => r.name === "☠️ Fósil");

        if (rolMiembro && member.roles.cache.has(rolMiembro.id)) {
          return interaction.reply({
            content: "⚠️ Ya aceptaste las reglas.",
            flags: 64,
          });
        }

        if (rolMiembro) await member.roles.add(rolMiembro);
        if (rolNivel1 && !member.roles.cache.has(rolNivel1.id)) {
          await member.roles.add(rolNivel1);
        }

        const userExist = await Level.findOne({ userId: member.id, guildId: guild.id });
        if (!userExist) {
          const newUser = new Level({
            userId: member.id,
            guildId: guild.id,
            level: 1,
            xp: 1,
          });
          await newUser.save();
        }

        return interaction.reply({
          content: "🙌 ¡Gracias por aceptar las reglas! Se te asignaron los roles **🦖 Mi genteo** y **☠️ Fósil**, y comenzás en el nivel 1 con 1 XP.",
          flags:64,
        });
      }
    }
  } catch (err) {
    console.error("❌ Error en interactionCreate:", err);

    // Si ya se respondió o se deferió, usar followUp, sino reply
    if (interaction.replied || interaction.deferred) {
      try {
        await interaction.followUp({
          content: "❌ Ocurrió un error. Contactá a un admin.",
          flags:64,
        });
      } catch (error) {
        console.error("❌ Error al enviar followUp en catch:", error);
      }
    } else {
      try {
        await interaction.reply({
          content: "❌ Ocurrió un error. Contactá a un admin.",
          flags:64,
        });
      } catch (error) {
        console.error("❌ Error al enviar reply en catch:", error);
      }
    }
  }
});

// Evento Ready
client.once(Events.ClientReady, async () => {

  try {
    const guild = client.guilds.cache.get(process.env.GUILD_ID)
    if (!guild) {
      console.error('❌ Guild no encontrado');
      return;
    }

    await rolEveryone(guild);
    await sendRules(client);
    await checkNewVideo(client);
    await checkKickStreamAPI(client);
  } catch (err) {
    console.error("❌ Error en inicialización de funciones externas:", err);
  }

  // Intervalos
  setInterval(async () => {
    try {
      await checkNewVideo(client);
    } catch (err) {
      console.error("⛔ Error ejecutando checkNewVideo:", err);
    }
  }, 300 * 1000);

  setInterval(async () => {
    try {
      await checkKickStreamAPI(client);
    } catch (err) {
      console.error("⛔ Error ejecutando checkKickStreamAPI:", err);
    }
  }, 300 * 1000);
});

// Eventos adicionales
client.on(Events.GuildMemberAdd, async (member) => {
  try {
    await guildMessageWelcome.execute(member);
  } catch (err) {
    console.error("❌ Error en guildMessageWelcome:", err);
  }
});

client.on("messageCreate", async (...args) => {
  try {
    await require("./events/guild/messageCreate")(...args);
  } catch (err) {
    console.error("❌ Error en messageCreate:", err);
  }
});

// Login
client.login(process.env.TOKEN).catch(err => {
  console.error("❌ Error al iniciar sesión en Discord:", err);
});

const express = require('express');
const app = express();
const PORT =  3000;

app.get('/', (req, res) => res.send('Bot activo'));
app.listen(PORT, () => console.log(`Servidor web activo en el puerto ${PORT}`));
