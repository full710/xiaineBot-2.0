const {
  EmbedBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} = require("discord.js");
require("dotenv").config();
const path = require("path");

module.exports = async (client) => {
  const canalReglas = client.channels.cache.get('1392887596639584337');
  const imagePath = path.join(__dirname, '../images/imagen_reglas.jpg')
  const attachment = new AttachmentBuilder(imagePath);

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
    .setImage("attachment://imagen_reglas.jgp")
    .setTitle("📕 | REGLAS GENERALES")
    .setColor(0x9d2c2d)
    .setDescription(`Seguí los Términos del Servicio y las Directivas de la Comunidad de Discord

1.1 - Debes tener mínimo 13 años para estar en Discord.
La plataforma de Discord requiere que tengas al menos 13 años para usarla. Si dices tener menos, resultará en un baneo permanente.

1.2 - No suplantes la identidad de otra persona.
Suplantar la identidad resultará en un baneo permanente.

1.3 - No filtres información personal ni compartas vías de acceso a ella.
Esto incluye teléfonos, WhatsApp, Telegram, direcciones, enlaces a grupos, etc. Resultará en un baneo permanente.

📙 | CONTENIDO

2.1 - No envíes contenido NSFW, obsceno o gore.

2.2 - No publiques contenido sexualmente explícito o sugestivo.
Incluye avatars, biografías, estados personalizados, emojis, stickers, gifs, fotos o videos. Resultará en baneo permanente.

2.3 - No envíes contenido no deseado o spam.

📘 | RESPETO

3.1 - No está permitido el acoso, bullying, hostigamiento o manipulación de ningún tipo hacia ningún miembro.

3.2 - No seas tóxico ni hagas discursos de odio.
Esto incluye toxicidad, racismo, sexismo, amenazas, etc.

3.3 - No realices difamación ni calumnias.
Si intentás dañar la reputación de alguien con información falsa, serás baneado.

3.4 - No hagas comentarios inapropiados que puedan incomodar a otros usuarios.
`);

  const buttonAcept = new ButtonBuilder()
    .setCustomId("aceptar_reglas")
    .setLabel("✅ Acepto las reglas")
    .setStyle(ButtonStyle.Success);

  const row = new ActionRowBuilder().addComponents(buttonAcept);

  await canalReglas.send({
    files: [attachment],
    embeds: [embed],
    components: [row],
  });
};
