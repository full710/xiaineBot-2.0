const Level = require('../../models/Levels.js')
const asignarRol = require('../roles/asignarRol.js')
const generateLevelCard = require("../cards/generateLevelCard.js");
const { AttachmentBuilder } = require("discord.js");

const { getTopUsers } = require("../../commands/utility/rank.js");


module.exports = async (message) => {
  if (message.author.bot || !message.guild) return;
  
  const rolMiembro = message.guild.roles.cache.find(r => r.name === "Miembro");
  if (!rolMiembro || !message.member.roles.cache.has(rolMiembro.id)) return;

  const xpAdd = Math.floor(Math.random() * 10) + 5;
  const top = await getTopUsers(message.guild.id);

  let userData = await Level.findOne({ userId: message.author.id, guildId: message.guild.id });

  if (!userData) {
    userData = new Level({
      userId: message.author.id,
      guildId: message.guild.id,
      xp: xpAdd,
    });
  } else {
    userData.xp += xpAdd;
  }

  const neededXP = userData.level * 100;

  if (userData.xp >= neededXP) {
    userData.level += 1;
    userData.xp = 0;

    await asignarRol(message.member, userData.level)

  const rango = require('../../utils/roles/rolesPorNivel.js').find(r =>
    userData.level >= r.nivelMin && userData.level <= r.nivelMax
  );

  const datosUsuario = {
    nombre: message.member.displayName,
    avatarURL: message.author.displayAvatarURL({
      extension: "png",
      size: 256,
    }),
    nivel: userData.level,
    xp: userData.xp,
    xpTotal: neededXP,
    rank: top.findIndex(u => u.userId === message.author.id) + 1,
    imagenRol: rango?.imagen,
    colorRol: rango?.color,
    nombreRol: rango?.nombre,
  };


  const imagen = await generateLevelCard(datosUsuario);
  const archivo = new AttachmentBuilder(imagen, { name: "nivel.png" });

  await message.channel.send({
    content: `${message.member}! Subiste al nivel ${userData.level}.`,
    files: [archivo],
  });
  }

  await userData.save();
};