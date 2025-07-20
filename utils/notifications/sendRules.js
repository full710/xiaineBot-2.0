const {
  EmbedBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} = require("discord.js");
require("dotenv").config();
const path = require("path");
const cards = require('../images/imagesURL.js');
const { loadImage } = require("canvas");
const cardReglasUrl = cards['card-reglas']


module.exports = async (client) => {
  const canalReglas = client.channels.cache.get(process.env.CHANNEL_RULES);
  const attachment = new AttachmentBuilder(cardReglasUrl, { name: "imagen_reglas.jpg" });

  if (!canalReglas || typeof canalReglas.send !== "function") return;

  const fetchMessages = await canalReglas.messages.fetch({ limit: 10 });
  const messagesExist = fetchMessages.some(
    (msg) =>
      msg.author.id === client.user.id &&
      msg.embeds.length &&
      msg.embeds[0].title == "📕 | REGLAS GENERALES"
  );

  if (messagesExist) return;

  const embed = new EmbedBuilder()
    .setImage("attachment://imagen_reglas.jpg")
    .setTitle("📕 | REGLAS GENERALES")
    .setColor(0x9d2c2d)
    .setDescription(process.env.REGLAS);

  const buttonAcept = new ButtonBuilder()
    .setCustomId("aceptar_reglas")
    .setLabel("✅🖤 Acepto las reglas")
    .setStyle(ButtonStyle.Secondary);

  const row = new ActionRowBuilder().addComponents(buttonAcept);

  await canalReglas.send({
    files: [attachment],
    embeds: [embed],
    components: [row],
  });
};
