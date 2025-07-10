const { Client, GatewayIntentBits } = require('discord.js')
require('dotenv').config()

const embedCommand = require('./test/test.js')

const client = new Client({
    intents:[
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ]
})

client.once('ready', () => {
    console.log('Bot iniciado');
})

client.on('messageCreate', (message) => {
    if(message.author.bot) return

    if(message.content === '!embed') {
        embedCommand.execute(message)
    }
})

client.login(process.env.TOKEN)