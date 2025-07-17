const Level = require('../models/Levels.js')
const asignarRol = require('./asignarRol.js')

module.exports = async (message) => {
  if (message.author.bot || !message.guild) return;

  const xpAdd = Math.floor(Math.random() * 10) + 5;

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
    message.channel.send(`🎉 ¡${message.author} ha subido al nivel ${userData.level}!`);
  }

  await userData.save();
};