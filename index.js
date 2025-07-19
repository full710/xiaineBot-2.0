const { Client, Events, GatewayIntentBits, Collection } = require("discord.js");
const mongoose = require("mongoose");
const fs = require("fs");
require("dotenv").config();

const guildMessageWelcome = require("./events/guild/guildMessajeWelcome.js");
const sendRules = require("./utils/notifications/sendRules.js");
const checkNewVideo = require("./utils/notifications/youTubeNotification.js");
const checkKickStreamAPI = require("./utils/notifications/kickNotification.js");

// Conexión a MongoDB
mongoose
  .connect(process.env.MONGODB_URI)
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

// Inicializar colección comandos
client.commands = new Collection();

// Cargar comandos slash desde ./commands/utility/
const commandFiles = fs
  .readdirSync("./commands/utility")
  .filter((file) => file.endsWith(".js"));

for (const file of commandFiles) {
  const command = require(`./commands/utility/${file}`);
  if ("data" in command && "execute" in command) {
    client.commands.set(command.data.name, command);
  } else {
    console.warn(
      `[ADVERTENCIA] El comando ${file} no tiene 'data' o 'execute'`
    );
  }
}

console.log(
  "Comandos slash registrados:",
  client.commands.map((cmd) => cmd.data.name).join(", ")
);

// Manejar comandos slash
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error("Error al ejecutar comando:", error);
    await interaction.reply({
      content: "❌ Hubo un error al ejecutar este comando.",
      flags: 64,
    });
  }
});

// Evento listo
client.once(Events.ClientReady, async () => {
  console.log(`Bot listo como ${client.user.tag}`);

  await sendRules(client);
  await checkNewVideo(client);
  await checkKickStreamAPI(client);
  setInterval(async () => {
    try {
      await checkNewVideo(client);
    } catch (err) {
      console.error("Error ejecutando checkNewVideo:", err);
    }
  }, 300 * 1000);
  setInterval(async () => {
    try {
      await checkKickStreamAPI(client);
    } catch (error) {
      console.error("Error ejecutando checkKickStreamApi", err);
    }
  }, 300 * 1000);
});

// EVENTO SENDRULES
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return;

  if (interaction.customId === "aceptar_reglas") {
    const rol = interaction.guild.roles.cache.find((r) => r.name === "Miembro");

    if (rol && !interaction.member.roles.cache.has(rol.id)) {
      await interaction.member.roles.add(rol);
    }
    if (interaction.member.roles.cache.has(rol.id)) {
      return await interaction.reply({
        content: "⚠️ Ya aceptaste las reglas y tenés el rol **Miembro**.",
        flags: 64,
      });
    }

    // ✅ RESPUESTA PRIVADA AL USUARIO
    await interaction.reply({
      content:
        "🙌 ¡Gracias por aceptar las reglas! Se te otorgó el rol de **Miembro**.",
      flags: 64,
    });
  }
});

client.on(Events.GuildMemberAdd, (member) => {
  guildMessageWelcome.execute(member);
});

client.on("messageCreate", require("./events/guild/messageCreate"));

// Login con token
client.login(process.env.TOKEN);
