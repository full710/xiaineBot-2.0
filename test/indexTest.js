const { Client, GatewayIntentBits, Collection, Events } = require('discord.js')
require('dotenv').config()
const sendRules = require('./sendRules.js')
const embedCommand = require('./test.js')

const client = new Client({
    intents:[
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
})

client.once('ready', () => {
    console.log('Bot iniciado');

})

client.on(Events.ClientReady, async () => {
    await sendRules(client)
})

client.on('messageCreate', (message) => {
    if(message.author.bot) return

    if(message.content === '!embed') {
        embedCommand.execute(message)
    }
})

client.on(Events.InteractionCreate, async interaction => {
    if(!interaction.isButton()) return

    if(interaction.customId === 'aceptar_reglas'){
        await interaction.reply({ content: '🙌 ¡Gracias por aceptar las reglas!', flags: 64})
    }
    
    const rol = interaction.guild.roles.cache.find(r => r.name === 'Miembro')
    if (rol && !interaction.member.roles.cache.has(rol.id)){
        await interaction.member.roles.add(rol)
    }
})


client.login('MTM5MDA5NDk3MjE5MDk4MjE0NA.G8svPM.doj0-7zH-e1T_OeWVkKxLANOt7KKK5aYdCPovs')