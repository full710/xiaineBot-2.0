const rolesPorNivel = require('../../utils/roles/rolesPorNivel.js');

module.exports = async function asignarRol(member, nivel) {
  try {
    const nuevoRango = rolesPorNivel.find(r => nivel >= r.nivelMin && nivel <= r.nivelMax);
    if (!nuevoRango) {
      console.warn(`[WARN] No se encontró rango para nivel ${nivel}`);
      return;
    }

    const rolesGuild = member.guild.roles.cache;
    const nuevoRol = rolesGuild.find(r => r.name === nuevoRango.nombre);
    if (!nuevoRol) {
      console.warn(`[WARN] No se encontró el rol '${nuevoRango.nombre}' en el servidor.`);
      return;
    }

    const rolesARemover = rolesPorNivel
      .filter(r => r.nombre !== nuevoRango.nombre)
      .map(r => rolesGuild.find(role => role.name === r.nombre))
      .filter(role => role && member.roles.cache.has(role.id));

    for (const rol of rolesARemover) {
      try {
        await member.roles.remove(rol);
      } catch (err) {
        console.error(`❌ Error al remover rol '${rol.name}' de ${member.user.tag}:`, err);
      }
    }

    if (!member.roles.cache.has(nuevoRol.id)) {
      try {
        await member.roles.add(nuevoRol);
      } catch (err) {
        console.error(`❌ Error al asignar rol '${nuevoRol.name}' a ${member.user.tag}:`, err);
      }
    }
  } catch (err) {
    console.error(`❌ Error inesperado en asignarRol para ${member.user.tag} nivel ${nivel}:`, err);
  }
};
