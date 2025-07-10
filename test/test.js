const { EmbedBuilder } = require("discord.js");

module.exports = {
  name: "embed",
  execute(message) {
    const embed = new EmbedBuilder()
      .setColor("#FF0000")
      .setTitle("🎬 ¡Nuevo video publicado!")
      .setURL("https://youtu.be/VIDEO_ID")
      .setDescription("Mirá el nuevo contenido en el canal de **Xiani**")
      .setImage("https://img.youtube.com/vi/VIDEO_ID/maxresdefault.jpg")
      .setTimestamp()
      .setFooter({
        text: "YouTube Bot",
        iconURL: "https://www.svgrepo.com/show/13671/youtube.svg",
      });

    message.channel.send({ embeds: [embed] });
  },
};
