const rolesPorNivel = require('../../utils/roles/rolesPorNivel.js');

module.exports = async function asignarRol(member, nivel) {
  const nuevoRango = rolesPorNivel.find(r => nivel >= r.nivelMin && nivel <= r.nivelMax);
  if (!nuevoRango) return;

  const rolesGuild = member.guild.roles.cache;
  const nuevoRol = rolesGuild.find(r => r.name === nuevoRango.nombre);
  if (!nuevoRol) return;


  const rolesARemover = rolesPorNivel
    .filter(r => r.nombre !== nuevoRango.nombre)
    .map(r => rolesGuild.find(role => role.name === r.nombre))
    .filter(role => role && member.roles.cache.has(role.id));

  for (const rol of rolesARemover) {
    await member.roles.remove(rol).catch(() => {});
  }

 
  if (!member.roles.cache.has(nuevoRol.id)) {
    await member.roles.add(nuevoRol).catch(() => {})
  }
};
