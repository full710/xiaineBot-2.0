const { SlashCommandBuilder } = require('discord.js');
const Levels = require('../../models/Levels.js');


module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Muestra el top 10 de usuarios con más nivel'),

  async execute(interaction) {
    const top = await Levels.find({ guildId: interaction.guild.id })
      .sort({ level: -1, xp: -1 })
      .limit(10);

    if (top.length === 0) {
      return interaction.reply('❌ No hay usuarios con nivel todavía.');
    }

    const lines = await Promise.all(top.map(async (user, i) => {
      const member = await interaction.guild.members.fetch(user.userId).catch(() => null);
      const username = member?.user.displayName|| "Usuario desconocido";
      return `**#${i + 1}** – ${username}: Nivel ${user.level} (${user.xp} XP)`;
    }));

    return interaction.reply({
      content: `🏆 **Ranking del servidor**\n\n${lines.join('\n')}`,
      ephemeral: false,
    });
  },
};
