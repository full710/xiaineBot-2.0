import { SlashCommandBuilder } from 'discord.js'
import { Level } from '../models/level.js'

export const data = new SlashCommandBuilder()
    .setName('level')
    .setDescription('Muestra tu nivel y experiencia actual.')

export const execute = async (interaction) => {
    const userId = interaction.user.id

    let userLevel = await Level.findOne({ userId })

    if (!userLevel) {
        return await interaction.reply({
            content: `${interaction.user.username}, aún no tienes experiencia. ¡Empieza a participar en el servidor!`,
            ephemeral: true,
        });
    }

    const xpNeeded = 100 * userLevel.level + 50 * (userLevel.level - 1)
    const progress = ((userLevel.xp / xpNeeded) * 100).toFixed(2)

    await interaction.reply({
        content: `📊 **${interaction.user}**, estás en el **nivel ${userLevel.level}** con **${userLevel.xp}/${xpNeeded} XP** (${progress}% hasta el próximo nivel).`,
        ephemeral: false,
    });
};
