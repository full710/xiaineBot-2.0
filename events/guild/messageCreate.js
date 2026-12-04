const Level = require('../../models/Levels.js');
const asignarRol = require('../roles/asignarRol.js');
const generateLevelCard = require("../cards/generateLevelCard.js");
const { AttachmentBuilder } = require("discord.js");
const { getTopUsers } = require("../../commands/utility/rank.js");
const rolesPorNivel = require('../../utils/roles/rolesPorNivel.js');
const { ROLE_MI_GENTE } = require('../../utils/constants.js');

const XP_COOLDOWN_MS = 60_000;
const xpCooldowns = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, ts] of xpCooldowns) {
    if (now - ts > XP_COOLDOWN_MS * 2) xpCooldowns.delete(key);
  }
}, 300_000);

module.exports = async (message) => {
  try {
    if (message.author.bot || !message.guild) return;

    const rolMiembro = message.guild.roles.cache.find(r => r.name === ROLE_MI_GENTE);
    if (!rolMiembro || !message.member.roles.cache.has(rolMiembro.id)) return;

    const cooldownKey = `${message.author.id}-${message.guild.id}`;
    const now = Date.now();
    if (xpCooldowns.has(cooldownKey) && now - xpCooldowns.get(cooldownKey) < XP_COOLDOWN_MS) return;
    xpCooldowns.set(cooldownKey, now);

    const xpAdd = Math.floor(Math.random() * 10) + 5;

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

      const newNeededXP = userData.level * 100;

      try {
        await asignarRol(message.member, userData.level);
      } catch (err) {
        console.error("❌ Error asignando rol:", err);
      }

      const rango = rolesPorNivel.find(r =>
        userData.level >= r.nivelMin && userData.level <= r.nivelMax
      ) || {};

      const top = await getTopUsers(message.guild.id).catch(err => {
        console.error("❌ Error obteniendo top usuarios:", err);
        return [];
      });

      const datosUsuario = {
        nombre: message.member.displayName || message.author.username,
        avatarURL: message.author.displayAvatarURL({
          extension: "png",
          size: 256,
        }),
        nivel: userData.level,
        xp: userData.xp,
        xpTotal: newNeededXP,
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

    const currentName = message.member.displayName || message.author.username;
    if (userData.username !== currentName) userData.username = currentName;

    await userData.save().catch(err => {
      console.error("❌ Error guardando datos de usuario:", err);
    });

  } catch (err) {
    console.error("❌ Error inesperado en el handler de mensajes:", err);
  }
};
