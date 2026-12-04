const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

let cachedCommands = null;

function loadLocalCommands() {
  if (cachedCommands) return cachedCommands;
  const commands = [];
  const commandPath = path.join(__dirname, '../../commands/utility');
  const files = fs.readdirSync(commandPath).filter(f => f.endsWith('.js'));
  for (const file of files) {
    try {
      const cmd = require(path.join(commandPath, file));
      if (cmd?.data?.toJSON) {
        commands.push({ file, json: cmd.data.toJSON(), name: cmd.data.name, description: cmd.data.description });
      }
    } catch (e) {
      commands.push({ file, error: e.message });
    }
  }
  cachedCommands = commands;
  return commands;
}

async function getRegisteredCommands(client, guildId) {
  try {
    const guild = client.guilds.cache.get(guildId);
    if (!guild) return { guild: [], global: [] };
    const guildCmds = await guild.commands.fetch();
    const globalCmds = await client.application.commands.fetch();
    return {
      guild: guildCmds.map(c => ({ id: c.id, name: c.name, description: c.description, type: 'guild' })),
      global: globalCmds.map(c => ({ id: c.id, name: c.name, description: c.description, type: 'global' })),
    };
  } catch (e) {
    return { guild: [], global: [], error: e.message };
  }
}

async function syncCommandsToGuild(client, guildId) {
  const local = loadLocalCommands().filter(c => !c.error);
  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
  const clientId = process.env.CLIENT_ID || client.user.id;

  const results = [];
  try {
    const response = await rest.put(
      Routes.applicationGuildCommands(clientId, guildId),
      { body: local.map(c => c.json) }
    );
    for (const cmd of response) {
      results.push({ name: cmd.name, status: 'synced', id: cmd.id });
    }
  } catch (e) {
    results.push({ name: '*', status: 'error', error: e.message });
  }
  return results;
}

function getCommandStatus(local, registered) {
  const allRegistered = [...registered.guild, ...registered.global];
  return local.map(cmd => {
    if (cmd.error) return { name: cmd.file, status: 'error', error: cmd.error };
    const found = allRegistered.find(r => r.name === cmd.name);
    return {
      name: cmd.name,
      description: cmd.json.description,
      status: found ? 'installed' : 'missing',
      type: found?.type || null,
      id: found?.id || null,
    };
  });
}

module.exports = { loadLocalCommands, getRegisteredCommands, syncCommandsToGuild, getCommandStatus };
