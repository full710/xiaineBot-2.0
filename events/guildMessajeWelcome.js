const { Events, AttachmentBuilder} = require('discord.js')
const path = require('path')
require('dotenv').config()

module.exports = {
    name : Events.GuildMemberAdd,
    once : false,
    execute(member) {
        const channel = member.guild.channels.cache.get(process.env.CHANNEL_WELCOME)
        
        if(!channel){
            console.log('Error al dar bienvenidaaaa', error);
            
        }
        const imagePath = path.join(__dirname, '../images/imagen_bienvenida.jpg')
        const attachment = new AttachmentBuilder(imagePath)

        channel.send(
            {content: `**¡Bienvenido/a ${member.user}** || No te olvides de leer las reglas ⁠📕┃reglas para evitar inconvenientes, gracias por unirte y que disfrutes tu estadía 🦎`,
            files : [attachment]
        }

        )
    }
}