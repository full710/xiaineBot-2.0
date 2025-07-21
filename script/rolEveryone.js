const Level = require("../models/Levels.js"); // ajusta ruta si hace falta

async function asignarRolesYBD(guild) {
  const rolMiGente = guild.roles.cache.find((r) => r.name === "🦖 Mi gente");
  const rolFosil = guild.roles.cache.find((r) => r.name === "☠️ Fósil");

  if (!rolMiGente || !rolFosil) {
    console.error("❌ No se encontraron los roles necesarios.");
    return;
  }

  await guild.members.fetch();

  const miembros = guild.members.cache;

  console.log(`ℹ️ Procesando ${miembros.size} miembros...`);

  for (const [id, member] of miembros) {
    try {
      if (!member.roles.cache.has(rolMiGente.id)) {
        await member.roles.add(rolMiGente);
        console.log(`✅ Rol 'Mi gente' asignado a ${member.user.tag}`);
      }
      if (!member.roles.cache.has(rolFosil.id)) {
        await member.roles.add(rolFosil);
        console.log(`✅ Rol 'Fósil' asignado a ${member.user.tag}`);
      }

      const existe = await Level.findOne({
        userId: member.id,
        guildId: guild.id,
      });
      if (!existe) {
        const nuevo = new Level({
          userId: member.id,
          guildId: guild.id,
          username: member.user.username,
          xp: 1,
          level: 1,
        });
        await nuevo.save();
        console.log(
          `💾 Usuario ${member.user.tag} agregado a la base de datos`
        );
      } else {
        if (existe.username !== member.user.username) {
          existe.username = member.user.username;
          await existe.save();
          console.log(`🔁 Nombre actualizado para ${member.user.tag}`);
        }
      }
    } catch (error) {
      console.error(`❌ Error con ${member.user.tag}:`, error);
    }
  }

  console.log("✅ Proceso finalizado");
}

module.exports = asignarRolesYBD;
