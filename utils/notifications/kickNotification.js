const { request } = require("undici");
const { EmbedBuilder } = require("discord.js");
const StreamState = require("../../models/StateStream.js");

async function checkKickStreamAPI(client) {
  const username = "xiaine";
  const guildId = process.env.GUILD_ID; // Asegurate de tener esto en .env

  try {
    const res = await request(`https://kick.com/api/v2/channels/${username}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        Accept: "application/json",
        Referer: `https://kick.com/${username}`,
      },
    });

    const data = await res.body.json();
    const isLive = data.livestream?.is_live === true;

    // ✅ Leer el último estado desde MongoDB
    let streamDoc = await StreamState.findOne({ guildId });

    if (!streamDoc) {
      streamDoc = new StreamState({ guildId, live: isLive });
      await streamDoc.save();
    } else {
      if (streamDoc.live === isLive) return; // Sin cambios, salimos
      streamDoc.live = isLive;
      await streamDoc.save();
    }

    const channel = await client.channels.fetch(process.env.CHANNEL_NOT);
    if (!channel) return console.log("❌ Canal no encontrado.");

    console.log(isLive ? "🔴 ON" : "⚫ OFF");

    if (isLive) {
      const embed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle(`🔴 EN VIVO: ${data.livestream.session_title}`)
        .setURL(`https://kick.com/${username}`)
        .setImage(data.banner_image?.url || "https://i.imgur.com/Q4Z1H0I.png")
        .setDescription(
          `**${data.user.username}** está transmitiendo en vivo. ¡Unite ahora!`
        )
        .addFields(
          {
            name: "👁️ Espectadores",
            value: data.livestream.viewer_count?.toString() || "Desconocido",
            inline: true,
          },
          {
            name: "🎮 Categoría",
            value: data.recent_categories?.[0]?.name || "Sin categoría",
            inline: true,
          },
          {
            name: "🔗 Link",
            value: `[Ver stream](https://kick.com/${username})`,
            inline: false,
          }
        );
      await channel.send({
        content: "@everyone",
        embeds: [embed],
      });
    } else {
      const embedOff = new EmbedBuilder()
        .setColor("#808080")
        .setTitle("⚫ El canal está OFFLINE")
        .setURL(`https://kick.com/${username}`)
        .setImage(data.banner_image?.url || "https://i.imgur.com/Q4Z1H0I.png")
        .setDescription(
          `**${data.user.username}** no está transmitiendo en este momento.`
        )
        .addFields(
          {
            name: "📅 Último stream",
            value: data.last_streamed_at
              ? `<t:${Math.floor(
                  new Date(data.last_streamed_at).getTime() / 1000
                )}:R>`
              : "Sin información",
            inline: true,
          },
          {
            name: "🔗 Canal",
            value: `[Visitar canal](https://kick.com/${username})`,
            inline: false,
          }
        );
      await channel.send({ embeds: [embedOff] });
    }
  } catch (error) {
    console.error("❌ Error al consultar Kick API:", error.message);
  }
}

module.exports = checkKickStreamAPI;
