const { Client, Events, GatewayIntentBits, Collection } = require('discord.js');
const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

// Conexión a MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Conectado a MongoDB'))
  .catch(err => console.error('❌ Error al conectar a MongoDB', err));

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
const commandFiles = fs.readdirSync('./commands/utility').filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(`./commands/utility/${file}`);
  if ('data' in command && 'execute' in command) {
    client.commands.set(command.data.name, command);
  } else {
    console.warn(`[ADVERTENCIA] El comando ${file} no tiene 'data' o 'execute'`);
  }
}

console.log('Comandos slash registrados:', client.commands.map(cmd => cmd.data.name).join(', '));

// Manejar comandos slash
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error('Error al ejecutar comando:', error);
    await interaction.reply({ content: '❌ Hubo un error al ejecutar este comando.', flags: 64 });
  }
});

// Evento listo
client.once(Events.ClientReady, () => {
  console.log(`Bot listo como ${client.user.tag}`);
});

// Otros eventos y funcionalidades que tenías, por ejemplo:

const guildMessageWelcome = require('./events/guildMessajeWelcome.js');
const sendRules = require('./utils/sendRules.js');
const checkNewVideo = require('./utils/youTubeNotification.js');

client.once(Events.ClientReady, async () => {
  await sendRules(client);
  setInterval(async () => {
    try {
      await checkNewVideo(client);
    } catch (err) {
      console.error('Error ejecutando checkNewVideo:', err);
    }
  }, 300 * 1000);
});

client.on(Events.GuildMemberAdd, member => {
  guildMessageWelcome.execute(member);
});

client.on('messageCreate', require('./events/messageCreate'));

// Login con token
client.login(process.env.TOKEN);
