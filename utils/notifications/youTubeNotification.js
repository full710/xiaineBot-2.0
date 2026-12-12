const https = require("https");
const { EmbedBuilder } = require("discord.js");
const LastVideo = require("../../models/LastVideo.js");
const ServerConfig = require("../../models/ServerConfig.js");

function fetchYouTubeRSSOnce(channelId) {
  return new Promise((resolve, reject) => {
    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`YouTube RSS status ${res.statusCode}`));
      }
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try {
          const entries = [];
          const entryBlocks = data.split("<entry>");
          for (let i = 1; i < entryBlocks.length; i++) {
            const block = entryBlocks[i];
            const videoId = block.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1];
            const title = block.match(/<title>(.*?)<\/title>/)?.[1];
            const published = block.match(/<published>(.*?)<\/published>/)?.[1];
            const author = block.match(/<author>[\s\S]*?<name>(.*?)<\/name>/)?.[1];
            const thumbnail = block.match(/<media:thumbnail url="(.*?)"/)?.[1];
            if (videoId) entries.push({ videoId, title: title || "Sin titulo", published, author: author || "Canal", thumbnail });
          }
          resolve(entries);
        } catch (e) {
          reject(new Error("Error parseando RSS: " + e.message));
        }
      });
    }).on("error", reject);
  });
}

async function fetchYouTubeRSS(channelId, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetchYouTubeRSSOnce(channelId);
    } catch (err) {
      if (i < retries - 1 && /status (5\d\d|429)/.test(err.message)) {
        const delay = (i + 1) * 5000;
        console.log(`⏳ YouTube RSS reintento ${i + 1}/${retries - 1} en ${delay / 1000}s (${err.message})`);
        await new Promise(r => setTimeout(r, delay));
      } else {
        throw err;
      }
    }
  }
}

async function checkNewVideo(client, serverConfig) {
  const configs = serverConfig
    ? [serverConfig]
    : await ServerConfig.find({
        active: true,
        "features.youtube": true,
        "integrations.youtubeChannelId": { $ne: null },
      });

  const results = [];

  for (const config of configs) {
    const result = { guildId: config.guildId, status: "ok", error: null };
    try {
      const ytChannelId = config.integrations?.youtubeChannelId;
      const notifChannelId = config.channels?.notifications;
      if (!ytChannelId || !notifChannelId) {
        result.status = "skipped";
        result.error = !ytChannelId ? "Sin YouTube Channel ID" : "Sin canal de notificaciones";
        results.push(result);
        continue;
      }

      const entries = await fetchYouTubeRSS(ytChannelId);
      if (entries.length === 0) {
        result.status = "ok";
        result.error = "Sin videos encontrados";
        results.push(result);
        continue;
      }

      const latestVideo = entries[0];
      let doc = await LastVideo.findOne({ guildId: config.guildId });

      if (!doc) {
        await LastVideo.create({
          guildId: config.guildId,
          lastVideoId: latestVideo.videoId,
          lastVideoTitle: latestVideo.title,
          lastVideoThumbnail: latestVideo.thumbnail || `https://img.youtube.com/vi/${latestVideo.videoId}/maxresdefault.jpg`,
          lastVideoAuthor: latestVideo.author,
          lastVideoDate: latestVideo.published ? new Date(latestVideo.published) : new Date(),
        });
        result.status = "ok";
        results.push(result);
        continue;
      }

      if (latestVideo.videoId !== doc.lastVideoId) {
        doc.lastVideoId = latestVideo.videoId;
        doc.lastVideoTitle = latestVideo.title;
        doc.lastVideoThumbnail = latestVideo.thumbnail || `https://img.youtube.com/vi/${latestVideo.videoId}/maxresdefault.jpg`;
        doc.lastVideoAuthor = latestVideo.author;
        doc.lastVideoDate = latestVideo.published ? new Date(latestVideo.published) : new Date();
        await doc.save();

        const channel = await client.channels.fetch(notifChannelId).catch(() => null);
        if (channel) {
          const t = config.notifTemplates || {};
          const embedTitle = (t.ytTitle || '🎬 **{title}**').replace(/{title}/g, latestVideo.title).replace(/{author}/g, latestVideo.author);
          const embedDesc = (t.ytDesc || 'Mira el nuevo contenido de **{author}**').replace(/{title}/g, latestVideo.title).replace(/{author}/g, latestVideo.author);
          const mention = t.ytMention || '@everyone';
          const publishedDate = latestVideo.published ? new Date(latestVideo.published) : null;
          const embed = new EmbedBuilder()
            .setColor("#FF0000")
            .setTitle(embedTitle)
            .setURL(`https://www.youtube.com/watch?v=${latestVideo.videoId}`)
            .setDescription(embedDesc)
            .setImage(latestVideo.thumbnail || `https://img.youtube.com/vi/${latestVideo.videoId}/maxresdefault.jpg`)
            .setTimestamp(publishedDate || new Date())
            .setFooter({ text: "XiaineBot - YouTube" });
          await channel.send({ embeds: [embed], content: mention });
        } else {
          result.status = "warning";
          result.error = `Canal ${notifChannelId} no accesible`;
        }
      }
    } catch (error) {
      result.status = "error";
      result.error = error.message;
      console.error(`❌ Error comprobando YT para ${config.guildId}:`, error.message);
    }
    results.push(result);
  }

  return results;
}

module.exports = checkNewVideo;
