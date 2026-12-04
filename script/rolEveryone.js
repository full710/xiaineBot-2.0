const Level = require("../models/Levels.js");
const { ROLE_MI_GENTE, ROLE_FOSIL } = require('../utils/constants.js');

async function asignarRolesYBD(guild) {
  const rolMiGente = guild.roles.cache.find((r) => r.name === ROLE_MI_GENTE);
  const rolFosil = guild.roles.cache.find((r) => r.name === ROLE_FOSIL);

  if (!rolMiGente) {
    console.warn(`⚠️ Rol "${ROLE_MI_GENTE}" no encontrado en ${guild.name}. Saltando asignacion de roles (la sincronizacion de BD continua).`);
  }
  if (!rolFosil) {
    console.warn(`⚠️ Rol "${ROLE_FOSIL}" no encontrado en ${guild.name}. Saltando asignacion de este rol.`);
  }

  await guild.members.fetch();

  const miembros = guild.members.cache;

  for (const [id, member] of miembros.filter(m => !m.user.bot)) {
    try {
      if (rolMiGente && !member.roles.cache.has(rolMiGente.id)) {
        await member.roles.add(rolMiGente).catch(err =>
          console.warn(`⚠️ No se pudo asignar "${ROLE_MI_GENTE}" a ${member.user.tag}: ${err.message}`)
        );
      }
      if (rolFosil && !member.roles.cache.has(rolFosil.id)) {
        await member.roles.add(rolFosil).catch(err =>
          console.warn(`⚠️ No se pudo asignar "${ROLE_FOSIL}" a ${member.user.tag}: ${err.message}`)
        );
      }

      const existe = await Level.findOne({ userId: member.id, guildId: guild.id });
      if (!existe) {
        const nuevo = new Level({
          userId: member.id,
          guildId: guild.id,
          username: member.user.username,
          xp: 1,
          level: 1,
        });
        await nuevo.save();
      } else if (existe.username !== member.user.username) {
        existe.username = member.user.username;
        await existe.save();
      }
    } catch (error) {
      console.error(`❌ Error con ${member.user.tag}:`, error.message);
    }
  }
}

module.exports = asignarRolesYBD;
