const { Events, AttachmentBuilder } = require("discord.js")
const { createCanvas, loadImage } = require("canvas")
const path = require("path")
require("dotenv").config()
const cards = require('../../utils/images/imagesURL.js')
const cardBienvenidaUrl = cards['card-bienvenida']


module.exports = {
  async execute(member) {
    const channel = member.guild.channels.cache.get(
      process.env.CHANNEL_WELCOME
    );
    if (!channel) return

    const canvas = createCanvas(900, 450)
    const ctx = canvas.getContext("2d")
    // const imgPath = path.join(__dirname, "../../images/imagen_bienvenida.png");
    // const imgPath = await loadImage(cardBienvenidaUrl)
    const background = await loadImage(cardBienvenidaUrl)
    ctx.drawImage(background, 0, 0, canvas.width, canvas.height)
    
    const avatarSize = 220
    const avatarX = (canvas.width - avatarSize) / 2
    const avatarY = 50
    
    ctx.save()

    ctx.beginPath()
    ctx.arc(
      avatarX + avatarSize / 2,
      avatarY + avatarSize / 2,
      avatarSize / 2,
      0,
      Math.PI * 2,
      true
    );
    ctx.closePath()
    ctx.clip()

    const avatar = await loadImage(
      member.user.displayAvatarURL({
        extension: "png",
        size: 256,
        forceStatic: true,
      })
    );
    ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize)

    ctx.restore()

   
    ctx.font = "bold 45px Sans-serif"
    ctx.fillStyle = "#ffffff"
    ctx.strokeStyle = "#fe5500"
    ctx.textAlign = "center"
    ctx.lineWidth = 3

    const textX = canvas.width / 2
    const textY = avatarY + avatarSize + 80
    ctx.shadowColor = "rgba(157, 44, 45, 0.9)"
    ctx.shadowBlur = 10
    ctx.shadowOffsetX = 3
    ctx.shadowOffsetY = 3
    const mensaje = `${member.user.displayName}`
    ctx.strokeText(mensaje, textX, textY)
    ctx.fillText(mensaje, textX, textY)

    const attachment = new AttachmentBuilder(canvas.toBuffer(), {
      name: "bienven.png",
    });

    channel.send({
      content: ` || No te olvides de leer las ⁠<#${process.env.CHANNEL_RULES}>  📕┃ para evitar inconvenientes, gracias por unirte y que disfrutes tu estadía 🦎`,
      files: [attachment],
    })
  },
}
