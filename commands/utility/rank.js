const {
  SlashCommandBuilder,
  AttachmentBuilder,
} = require('discord.js');

const Levels = require("../../models/Levels.js");
const generateRankCard = require('../../events/cards/generateRankCard.js');

async function getTopUsers(guildId, limit = 10) {
  try {
    return await Levels.find({ guildId }).sort({ level: -1, xp: -1 }).limit(limit);
  } catch (err) {
    console.error("❌ Error obteniendo top usuarios:", err);
    return [];
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Muestra el top 10 de usuarios con más nivel'),

  async execute(interaction) {
    try {
      console.log(`🔍 /rank: guildId=${interaction.guild.id}, user=${interaction.user.tag}`);
      await interaction.deferReply();

      const top = await getTopUsers(interaction.guild.id);
      console.log(`🔍 /rank: top users = ${top.length}, primero = ${top[0] ? `${top[0].username} lvl${top[0].level}` : 'ninguno'}`);
      if (top.length === 0) {
        return interaction.editReply('❌ No hay usuarios con nivel todavía.');
      }

      const topWithNames = await Promise.all(
        top.map(async (user) => {
          try {
            const member = await interaction.guild.members.fetch(user.userId);
            return {
              ...user.toObject(),
              username: member.user.displayName || member.user.username || "Usuario desconocido",
              avatarURL: member.user.displayAvatarURL({
                extension: "png",
                size: 256,
              }),
            };
          } catch (fetchErr) {
            console.log(`🔍 /rank: no se pudo fetch member ${user.userId}: ${fetchErr.message}`);
            return {
              ...user.toObject(),
              username: "Usuario desconocido",
              avatarURL: null,
            };
          }
        })
      );
      console.log(`🔍 /rank: topWithNames listo, generando imagen...`);

      let imageBuffer;
      try {
        imageBuffer = await generateRankCard(topWithNames);
        console.log(`🔍 /rank: imagen generada, tamaño = ${imageBuffer?.length || 0} bytes`);
      } catch (err) {
        console.error("❌ /rank: error generando imagen de ranking:", err);
      }

      if (!imageBuffer) {
        return interaction.editReply('❌ Error generando la imagen del ranking.');
      }

      const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'rank.png',
      });

      return interaction.editReply({
        content: '🏆 Ranking del servidor:',
        files: [attachment],
        ephemeral: false,
      });

    } catch (err) {
      console.error("❌ Error ejecutando comando /rank:", err);
      if (interaction.deferred || interaction.replied) {
        return interaction.editReply('❌ Ocurrió un error inesperado.');
      } else {
        return interaction.reply('❌ Ocurrió un error inesperado.');
      }
    }
  },

  getTopUsers
};
