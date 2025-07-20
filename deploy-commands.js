const { REST, Routes } = require('discord.js');
const { readdirSync } = require('fs');
require('dotenv').config();
const path = require('path');

const commands = [];
const commandPath = path.join(__dirname, 'commands/utility');
const commandFiles = readdirSync(commandPath).filter(file => file.endsWith('.js'));

// Validar archivos de comandos
for (const file of commandFiles) {
  try {
    const command = require(`./commands/utility/${file}`);
    if (command?.data?.toJSON) {
      commands.push(command.data.toJSON());
    } else {
      console.warn(`⚠️ El comando "${file}" no tiene una estructura válida.`);
    }
  } catch (err) {
    console.error(`❌ Error al cargar el comando ${file}:`, err);
  }
}

// Validar token y IDs
if (!process.env.TOKEN || !process.env.CLIENT_ID || !process.env.GUILD_ID) {
  console.error("❌ Faltan variables de entorno: TOKEN, CLIENT_ID o GUILD_ID.");
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('🔄 Registrando slash commands...');

    const response = await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );

    console.log(`✅ Comandos registrados correctamente. Total: ${response.length}`);
  } catch (err) {
    console.error('❌ Error al registrar comandos:', err);
    process.exit(1); // salir con error para CI/CD o debug automático
  }
})();
