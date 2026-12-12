const {
  EmbedBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} = require("discord.js");
require("dotenv").config();
const cards = require('../images/imagesURL.js');
const defaultImageUrl = cards['card-reglas'];

module.exports = async (client, serverConfig) => {
  const channelId = serverConfig?.channels?.rules;
  if (!channelId) return;

  const canalReglas = client.channels.cache.get(channelId);
  if (!canalReglas || typeof canalReglas.send !== "function") return;

  const fetchMessages = await canalReglas.messages.fetch({ limit: 10 });
  const messagesExist = fetchMessages.some(
    (msg) =>
      msg.author.id === client.user.id &&
      msg.embeds.length &&
      msg.embeds[0].title == "📕 | REGLAS GENERALES"
  );

  if (messagesExist) return;

  const imageUrl = serverConfig.rulesImageUrl || defaultImageUrl;
  const rulesText = serverConfig.rulesText || process.env.REGLAS || 'Reglas del servidor - Por configurar';

  const attachment = new AttachmentBuilder(imageUrl, { name: "imagen_reglas.jpg" });

  const embed = new EmbedBuilder()
    .setImage("attachment://imagen_reglas.jpg")
    .setTitle("📕 | REGLAS GENERALES")
    .setColor(0x9d2c2d)
    .setDescription(rulesText);

  const buttonAcept = new ButtonBuilder()
    .setCustomId("aceptar_reglas")
    .setLabel("✅🖤 Acepto las reglas")
    .setStyle(ButtonStyle.Secondary);

  const row = new ActionRowBuilder().addComponents(buttonAcept);

  const sent = await canalReglas.send({
    files: [attachment],
    embeds: [embed],
    components: [row],
  });

  const ServerConfig = require('../../models/ServerConfig.js');
  await ServerConfig.findOneAndUpdate({ guildId: serverConfig.guildId }, { $set: { rulesMessageId: sent.id } }).catch(err => console.error('❌ sendRules: error guardando rulesMessageId:', err.message));
};
