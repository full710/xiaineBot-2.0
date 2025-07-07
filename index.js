const { Client, Events, GatewayIntentBits } = require('discord.js')
const guildMessajeWelcome = require('./events/guildMessajeWelcome.js')
const sendRules = require('./utils/sendRules.js')
const checkNewVideo = require('./utils/youTubeNotification.js')
require('dotenv').config()

const client = new Client({ 
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent   
    ] 
})

// Levantar bot
client.once(Events.ClientReady, async readyClient => {
    console.log(`Listo, registrado como ${readyClient.user.tag}`)
    await sendRules(readyClient)

    setInterval(async () => {
    try {
        await checkNewVideo(readyClient);
    } catch (err) {
        console.error("Error ejecutando checkNewVideo:", err);
    }
}, 300 * 1000);
})

// Eventos bot

client.on(Events.GuildMemberAdd, member =>{
    guildMessajeWelcome.execute(member)
})


client.login(process.env.TOKEN)