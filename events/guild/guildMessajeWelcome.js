const { AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
require("dotenv").config();
const cards = require('../../utils/images/imagesURL.js');

const cardBienvenidaUrl = cards['card-bienvenida'];

module.exports = {
  async execute(member) {
    try {
      const channel = member.guild.channels.cache.get(process.env.CHANNEL_WELCOME);
      if (!channel) {
        console.warn(`[WARN] Canal de bienvenida no encontrado (ID: ${process.env.CHANNEL_WELCOME})`);
        return;
      }

      const canvas = createCanvas(900, 450);
      const ctx = canvas.getContext("2d");

      // Fondo
      let background;
      try {
        background = await loadImage(cardBienvenidaUrl);
        ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
      } catch (error) {
        console.error("❌ Error cargando la imagen de fondo:", error);
        return channel.send("⚠️ No se pudo generar la imagen de bienvenida.");
      }

      // Avatar
      const avatarSize = 220;
      const avatarX = (canvas.width - avatarSize) / 2;
      const avatarY = 50;

      ctx.save();
      ctx.beginPath();
      ctx.arc(
        avatarX + avatarSize / 2,
        avatarY + avatarSize / 2,
        avatarSize / 2,
        0,
        Math.PI * 2,
        true
      );
      ctx.closePath();
      ctx.clip();

      let avatar;
      try {
        avatar = await loadImage(
          member.user.displayAvatarURL({
            extension: "png",
            size: 256,
            forceStatic: true,
          })
        );
        ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
      } catch (error) {
        console.error("❌ Error cargando avatar del usuario:", error);
      }

      ctx.restore();

      // Texto
      ctx.font = "bold 45px Sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#fe5500";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.shadowColor = "rgba(157, 44, 45, 0.9)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;

      const mensaje = `${member.user.displayName}`;
      const textX = canvas.width / 2;
      const textY = avatarY + avatarSize + 80;

      ctx.strokeText(mensaje, textX, textY);
      ctx.fillText(mensaje, textX, textY);

      const attachment = new AttachmentBuilder(canvas.toBuffer(), {
        name: "bienven.png",
      });

      // Enviar mensaje
      try {
        await channel.send({
          content: `**Bienvenido/a** <@${member.user.displayName}>|| No te olvides de leer las <#${process.env.CHANNEL_RULES}> 📕┃ para evitar inconvenientes, gracias por unirte y que disfrutes tu estadía 🦎`,
          files: [attachment],
        });
      } catch (error) {
        console.error("❌ Error al enviar el mensaje de bienvenida:", error);
      }

    } catch (err) {
      console.error("❌ Error inesperado en el evento de bienvenida:", err);
    }
  },
};
