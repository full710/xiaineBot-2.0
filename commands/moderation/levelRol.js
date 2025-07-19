const { SlashCommandBuilder } = require('discord.js')
const axios = require('axios')
const FormData = require('form-data')
const RolesLevel = require('../../models/RolesLevel.js')

module.exports = {
    data: new SlashCommandBuilder()
        .setName('Agregar rol por nivel')
        .setDescription('Agrega un rol por cada nivel especifico')
        .addIntegerOption(option =>
            option.setName('Nivel').setDescription('Nivel requerido').setRequired(true))
        .addRoleOption(option => 
            option.setName('')
        )
}