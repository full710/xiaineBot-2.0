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
    console.log(`🔍 /nivel: userId=${interaction.user.id}, guildId=${interaction.guild.id}`);
    const user = await Levels.findOne({
      userId: interaction.user.id,
      guildId: interaction.guild.id,
    });
    console.log(`🔍 /nivel: DB result =`, user ? `level=${user.level} xp=${user.xp}` : 'null (no encontrado)');

    if (!user) {
      return interaction.reply({
        content: "❌ Aún no tenés XP acumulada.",
        ephemeral: true,
      });
    }
    user.username = interaction.user.username;
    await user.save();

    const top = await getTopUsers(interaction.guild.id);
    console.log(`🔍 /nivel: top users count = ${top.length}`);
    const neededXP = user.level * 100;

    const rango = rolesPorNivel.find(
      (r) => user.level >= r.nivelMin && user.level <= r.nivelMax
    );
    console.log(`🔍 /nivel: rango = ${rango ? rango.nombre : 'ninguno'}, imagenRol = ${rango?.imagen || 'null'}`);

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
    console.log(`🔍 /nivel: datosUsuario =`, JSON.stringify(datosUsuario));

    try {
      const imagen = await generateLevelCard(datosUsuario);
      console.log(`🔍 /nivel: imagen generada, tamaño = ${imagen?.length || 0} bytes`);
      const archivoImagen = new AttachmentBuilder(imagen, {
        name: "nivel.png",
      });
      return interaction.reply({
        files: [archivoImagen],
      });
    } catch (imgErr) {
      console.error(`❌ /nivel: error generando imagen:`, imgErr);
      return interaction.reply({ content: '❌ Error generando la tarjeta de nivel.', ephemeral: true });
    }
  },
};
