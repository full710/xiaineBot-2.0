const {
  SlashCommandBuilder,
  AttachmentBuilder,
} = require('discord.js');

const Levels = require("../../models/Levels.js");
const generateRankCard = require('../../events/cards/generateRankCard.js');

async function getTopUsers(guildId, limit = 10) {
  return await Levels.find({ guildId }).sort({ level: -1, xp: -1 }).limit(limit);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Muestra el top 10 de usuarios con más nivel'),

  async execute(interaction) {
    const top = await getTopUsers(interaction.guild.id);
    await interaction.deferReply();
    if (top.length === 0) {
      return interaction.editReply('❌ No hay usuarios con nivel todavía.');
    }

    // Agregamos nombres de usuario para mostrar en la imagen
    const topWithNames = await Promise.all(
      top.map(async (user) => {

        const member = await interaction.guild.members.fetch(user.userId).catch(() => null);
        const username = member?.user.displayName || "Usuario desconocido";
        const avatarURL = member?.user.displayAvatarURL({
        extension: "png",
        size: 256,
      })
        return {
          ...user.toObject(), // Convierte el documento Mongoose en objeto plano
          username,
          avatarURL
        };
      })
    );

    // Generar imagen del ranking
    const imageBuffer = await generateRankCard(topWithNames);

    const attachment = new AttachmentBuilder(imageBuffer, {
      name: 'rank.png',
    });

    return interaction.editReply({
      content: '🏆 Ranking del servidor:',
      files: [attachment],
      ephemeral: false,
    });
  },

  getTopUsers
};