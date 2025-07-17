const { execute } = require('../commands/utility/rank')
const levelRol = require('../config/levelRol.js')
const { once } = require('../models/Levels')

module.exports = {
    name: 'createRol',
    once: true,
    async execute(client){
        client.guilds.cache.forEach(async (guild) => {
            const existRoles = guild.roles.cache

            for (let nivel = 1; nivel <= 10; nivel++){
                const roleName = `Nivel ${nivel}`
                let rol = existRoles.find((r) => r.name === roleName)
            }
            if (!rol) {
          try {
            rol = await guild.roles.create({
              name: roleName,
              color: 'Random',
              reason: 'Creación automática de roles por nivel',
            });

            console.log(`🛠 Rol creado: ${rol.name} (${rol.id}) en ${guild.name}`);
          } catch (error) {
            console.error(`❌ Error creando rol ${roleName} en ${guild.name}:`, error);
          }
        }

        levelRol[nivel] = rol.id;

        });
    }
}

