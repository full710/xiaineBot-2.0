const { REST, Routes } = require('discord.js');
const { readdirSync } = require('fs');
require('dotenv').config()
const path = require('path');



const commands = [];
const commandFiles = readdirSync('./commands/utility/').filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(`./commands/utility/${file}`);
  commands.push(command.data.toJSON());
}

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('🔄 Registrando slash commands...');
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );
    console.log('✅ Comandos registrados correctamente.');
  } catch (err) {
    console.error('❌ Error al registrar comandos:', err);
  }
})();
