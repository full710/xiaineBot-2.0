const { EmbedBuilder, AttachmentBuilder } = require('discord.js')
require('dotenv').config()
const path = require('path')


module.exports = async (client) =>{ 
  const canalReglas = client.channels.cache.get(process.env.CHANNEL_RULES)
  const imagePath = path.join(__dirname, '../images/imagen_reglas.jpg')
  const attachment = new AttachmentBuilder(imagePath)

  if(!canalReglas || typeof canalReglas.send !== 'function') return

  const fetchMessages = await canalReglas.messages.fetch({ limit: 10 })
  const messagesExist = fetchMessages.some(msg => 
    msg.author.id === client.user.id && msg.embeds.length && msg.embeds[0].title == '📕 | REGLAS GENERALES'
  )

  if(messagesExist) return

  const embed = new EmbedBuilder()
    .setImage('attachment://imagen_reglas.jgp')
    .setTitle('📕 | REGLAS GENERALES')
    .setColor(0x9d2c2d)
    .setDescription(process.env.REGLAS)

  await canalReglas.send({ files : [attachment] , embeds : [embed] })
}