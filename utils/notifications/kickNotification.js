const https = require("https");
const { EmbedBuilder } = require("discord.js");
const StreamState = require("../../models/StateStream.js");
const ServerConfig = require("../../models/ServerConfig.js");

function fetchKickChannel(username) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "kick.com",
      path: `/api/v2/channels/${encodeURIComponent(username)}`,
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    };
    https.get(options, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        if (res.statusCode !== 200) {
          return reject(new Error(`Kick API status ${res.statusCode}: ${data.slice(0, 200)}`));
        }
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error("Error parseando respuesta Kick: " + e.message));
        }
      });
    }).on("error", reject);
  });
}

async function checkKickStreamAPI(client, serverConfig) {
  const configs = serverConfig
    ? [serverConfig]
    : await ServerConfig.find({
        active: true,
        "features.kick": true,
        "integrations.kickUsername": { $ne: null },
      });

  const results = [];

  for (const config of configs) {
    const result = { guildId: config.guildId, status: "ok", error: null };
    try {
      const username = config.integrations?.kickUsername;
      const notifChannelId = config.channels?.notifications;
      if (!username || !notifChannelId) {
        result.status = "skipped";
        result.error = !username ? "Sin Kick username" : "Sin canal de notificaciones";
        results.push(result);
        continue;
      }

      const guildId = config.guildId;

      let data;
      try {
        data = await fetchKickChannel(username);
      } catch (kickErr) {
        result.status = "error";
        result.error = kickErr.message;
        console.error(`❌ Error Kick API para ${guildId}:`, kickErr.message);
        results.push(result);
        continue;
      }

      if (!data || !data.user) {
        result.status = "error";
        result.error = "Respuesta de Kick invalida o canal no encontrado";
        results.push(result);
        continue;
      }

      const isLive = data.livestream?.is_live === true;

      let streamDoc = await StreamState.findOne({ guildId });
      if (!streamDoc) {
        streamDoc = new StreamState({ guildId, live: isLive });
        await streamDoc.save();
        results.push(result);
        continue;
      }

      if (streamDoc.live === isLive) {
        results.push(result);
        continue;
      }

      streamDoc.live = isLive;
      await streamDoc.save();

      const channel = await client.channels.fetch(notifChannelId).catch(() => null);
      if (!channel) {
        result.status = "warning";
        result.error = `Canal ${notifChannelId} no accesible`;
        results.push(result);
        continue;
      }

      const t = config.notifTemplates || {};
      if (isLive) {
        const streamTitle = data.livestream.session_title || "Sin titulo";
        const liveTitle = (t.kickLiveTitle || '🔴 EN VIVO: {title}').replace(/{title}/g, streamTitle).replace(/{username}/g, data.user.username);
        const liveDesc = (t.kickLiveDesc || '**{username}** esta transmitiendo en vivo. Unite ahora!').replace(/{title}/g, streamTitle).replace(/{username}/g, data.user.username);
        const mention = t.kickMention || '@everyone';
        const embed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle(liveTitle)
          .setURL(`https://kick.com/${username}`)
          .setImage(data.banner_image?.url || null)
          .setDescription(liveDesc)
          .addFields(
            { name: "👁️ Espectadores", value: String(data.livestream.viewer_count ?? "Desconocido"), inline: true },
            { name: "🎮 Categoria", value: data.recent_categories?.[0]?.name || "Sin categoria", inline: true },
            { name: "🔗 Link", value: `[Ver stream](https://kick.com/${username})`, inline: false }
          )
          .setTimestamp()
          .setFooter({ text: "XiaineBot - Kick" });
        await channel.send({ content: mention, embeds: [embed] });
      } else {
        const offTitle = (t.kickOfflineTitle || '⚫ El canal esta OFFLINE').replace(/{username}/g, data.user.username);
        const offDesc = (t.kickOfflineDesc || '**{username}** no esta transmitiendo en este momento.').replace(/{username}/g, data.user.username);
        const embedOff = new EmbedBuilder()
          .setColor("#808080")
          .setTitle(offTitle)
          .setURL(`https://kick.com/${username}`)
          .setDescription(offDesc)
          .addFields(
            { name: "🔗 Canal", value: `[Visitar canal](https://kick.com/${username})`, inline: false }
          )
          .setTimestamp()
          .setFooter({ text: "XiaineBot - Kick" });
        await channel.send({ embeds: [embedOff] });
      }
    } catch (error) {
      result.status = "error";
      result.error = error.message;
      console.error(`❌ Error Kick para ${config.guildId}:`, error.message);
    }
    results.push(result);
  }

  return results;
}

module.exports = checkKickStreamAPI;
