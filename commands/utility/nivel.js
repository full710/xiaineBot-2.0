const { SlashCommandBuilder, AttachmentBuilder } = require("discord.js");

const Levels = require("../../models/Levels.js");
const generateLevelCard = require("../../events/cards/generateLevelCard.js");
const { getTopUsers } = require("./rank.js");
const rolesPorNivel = require("../../utils/roles/rolesPorNivel.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("nivel")
    .setDescription("Muestra tu nivel actual"),

  async execute(interaction) {
    const user = await Levels.findOne({
      userId: interaction.user.id,
      guildId: interaction.guild.id,
    });

    if (!user) {
      return interaction.reply({
        content: "❌ Aún no tenés XP acumulada.",
        ephemeral: true,
      });
    }
    user.username = interaction.user.username; // Actualiza el nombre
    await user.save();

    const top = await getTopUsers(interaction.guild.id);
    const neededXP = user.level * 100;

    // Buscar el rango/rol del usuario según su nivel
    const rango = rolesPorNivel.find(
      (r) => user.level >= r.nivelMin && user.level <= r.nivelMax
    );

    const datosUsuario = {
      nombre: interaction.user.displayName,
      avatarURL: interaction.user.displayAvatarURL({
        extension: "png",
        size: 256,
      }),
      nivel: user.level,
      xp: user.xp,
      xpTotal: neededXP,
      rank: top.findIndex((u) => u.userId === interaction.user.id) + 1,
      imagenRol: rango?.imagen,
      colorRol: rango?.color,
      nombreRol: rango?.nombre,
    };

    const imagen = await generateLevelCard(datosUsuario);
    const archivoImagen = new AttachmentBuilder(imagen, {
      name: "nivel.png",
    });

    return interaction.reply({
      files: [archivoImagen],
    });
  },
};
