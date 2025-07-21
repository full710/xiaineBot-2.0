const Level = require('../../models/Levels.js');
const asignarRol = require('../roles/asignarRol.js');
const generateLevelCard = require("../cards/generateLevelCard.js");
const { AttachmentBuilder } = require("discord.js");

const { getTopUsers } = require("../../commands/utility/rank.js");

module.exports = async (message) => {
  try {
    if (message.author.bot || !message.guild) return;

    const rolMiembro = message.guild.roles.cache.find(r => r.name === "🦖 Mi gente");
    if (!rolMiembro || !message.member.roles.cache.has(rolMiembro.id)) return;

    const xpAdd = Math.floor(Math.random() * 10) + 5;
    const top = await getTopUsers(message.guild.id).catch(err => {
      console.error("❌ Error obteniendo top usuarios:", err);
      return [];
    });

    let userData = await Level.findOne({ userId: message.author.id, guildId: message.guild.id }).catch(err => {
      console.error("❌ Error buscando datos de usuario en DB:", err);
      return null;
    });

    if (!userData) {
      userData = new Level({
        userId: message.author.id,
        guildId: message.guild.id,
        xp: xpAdd,
        level: 1,
      });
    } else {
      userData.xp += xpAdd;
    }

    const neededXP = (userData.level || 1) * 100;

    if (userData.xp >= neededXP) {
      userData.level = (userData.level || 1) + 1;
      userData.xp = 0;

      try {
        await asignarRol(message.member, userData.level);
      } catch (err) {
        console.error("❌ Error asignando rol:", err);
      }

      const rolesPorNivel = require('../../utils/roles/rolesPorNivel.js');
      const rango = rolesPorNivel.find(r =>
        userData.level >= r.nivelMin && userData.level <= r.nivelMax
      ) || {};

      const datosUsuario = {
        nombre: message.member.displayName || message.author.username,
        avatarURL: message.author.displayAvatarURL({
          extension: "png",
          size: 256,
        }),
        nivel: userData.level,
        xp: userData.xp,
        xpTotal: neededXP,
        rank: top.findIndex(u => u.userId === message.author.id) + 1 || "N/A",
        imagenRol: rango.imagen,
        colorRol: rango.color,
        nombreRol: rango.nombre,
      };

      let imagen;
      try {
        imagen = await generateLevelCard(datosUsuario);
      } catch (err) {
        console.error("❌ Error generando tarjeta de nivel:", err);
      }

      if (imagen) {
        const archivo = new AttachmentBuilder(imagen, { name: "nivel.png" });
        try {
          await message.channel.send({
            content: `${message.member}! Subiste al nivel ${userData.level}.`,
            files: [archivo],
          });
        } catch (err) {
          console.error("❌ Error enviando mensaje de nivel:", err);
        }
      }
    }

    await userData.save().catch(err => {
      console.error("❌ Error guardando datos de usuario:", err);
    });

  } catch (err) {
    console.error("❌ Error inesperado en el handler de mensajes:", err);
  }
};
