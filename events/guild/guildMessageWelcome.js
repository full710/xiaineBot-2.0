const { AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const cards = require('../../utils/images/imagesURL.js');
const ServerConfig = require('../../models/ServerConfig.js');

const cardBienvenidaUrl = cards['card-bienvenida'];

module.exports = {
  async execute(member) {
    try {
      const config = await ServerConfig.findOne({ guildId: member.guild.id, active: true });
      if (!config?.features?.welcome) return;
      const welcomeChannelId = config?.channels?.welcome;
      const rulesChannelId = config?.channels?.rules;

      if (!welcomeChannelId) return;

      const channel = member.guild.channels.cache.get(welcomeChannelId);
      if (!channel) {
        console.warn(`[WARN] Canal de bienvenida no encontrado (ID: ${welcomeChannelId})`);
        return;
      }

      const canvas = createCanvas(900, 450);
      const ctx = canvas.getContext("2d");

      let background;
      try {
        background = await loadImage(cardBienvenidaUrl);
        ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
      } catch (error) {
        console.error("❌ Error cargando la imagen de fondo:", error);
        return channel.send("⚠️ No se pudo generar la imagen de bienvenida.");
      }

      const avatarSize = 220;
      const avatarX = (canvas.width - avatarSize) / 2;
      const avatarY = 50;

      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2, true);
      ctx.closePath();
      ctx.clip();

      try {
        const avatar = await loadImage(member.user.displayAvatarURL({ extension: "png", size: 256, forceStatic: true }));
        ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
      } catch (error) {
        console.error("❌ Error cargando avatar del usuario:", error);
      }

      ctx.restore();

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

      const attachment = new AttachmentBuilder(canvas.toBuffer("image/png"), { name: "bienven.png" });

      const rulesRef = rulesChannelId ? `<#${rulesChannelId}>` : 'las reglas';
      try {
        await channel.send({
          content: `**¡Bienvenido/a** ${member.user}! || No te olvides de leer las ${rulesRef} 📕 para evitar inconvenientes, gracias por unirte y que disfrutes tu estadía 🦎`,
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
