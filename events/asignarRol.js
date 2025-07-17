const levelRol = require('../config/levelRol.js')

async function asignarRolNivel(member, nuevoNivel){
    const rolId = levelRol[nuevoNivel]

    if(!rolId) return

    const role = member.guild.roles.cache.get(rolId)
    if(!role) return

    const rolRemove = Object.values(levelRol).filter(id => id !== rolId)
    await member.roles.remove(rolRemove).catch(console.error)

    await member.roles.add(role).catch(console.error)
}

module.exports = asignarRolNivel