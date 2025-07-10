const { SlashCommandBuilder } = require('discord.js')
const Levels = require('../../models/Levels.js');


module.exports = {
    data: new SlashCommandBuilder()
        .setName('nivel')
        .setDescription('Muestra tu nivel actual'),
    
    async execute(interaction){
        const user  = await Levels.findOne({
            userId: interaction.user.id,
            guildId: interaction.guild.id
        })

        if(!user) {
            return interaction.reply({
                content: '❌ Aún no tenés XP acumulada.',
                ephemeral: true,
            })
        }

        const neededXP = user.level * 100
        return interaction.reply(
            `📊 Nivel: **${user.level}** | XP: **${user.xp}/${neededXP}**`
        )
    }
}