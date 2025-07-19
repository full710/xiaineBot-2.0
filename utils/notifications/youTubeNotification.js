const ytch = require("yt-channel-info");
const fs = require("fs");
const { EmbedBuilder } = require("discord.js");
require("dotenv").config();

const lastVideoFile = "./data/lastVideo.json";

function readLastVideoId() {
  try {
    const data = fs.readFileSync(lastVideoFile, "utf8");
    const json = JSON.parse(data);
    return json.lastVideoId;
  } catch (err) {
    return null;
  }
}

function writeLastVideoId(videoId) {
  const json = { lastVideoId: videoId };
  fs.writeFileSync(lastVideoFile, JSON.stringify(json, null, 2));
}

async function checkNewVideo(client) {
  try {
    console.log("⏱️ Ejecutando chequeo de videos...");

    const options = {
      channelId: process.env.CHANNEL_YT_ID,
      sortBy: "newest",
      channelIdType: 0,
    };

    const data = await ytch.getChannelVideos(options);
    const videos = data.items;
    console.log("📺 Videos obtenidos:", videos.length);

    if (videos.length > 0) {
      const latestVideo = videos[0];
      console.log("🆕 Último video ID en API:", latestVideo.videoId);

      let lastVideoId = readLastVideoId();
      console.log("📝 Último video ID almacenado:", lastVideoId);

      if (latestVideo.videoId !== lastVideoId) {
        writeLastVideoId(latestVideo.videoId);

        const channel = await client.channels.fetch(process.env.CHANNEL_NOT);
        if (channel) {
          const embed = new EmbedBuilder()
            .setColor("#FF0000")
            .setTitle(`🎬 **${latestVideo.title}**`)
            .setURL(`https://www.youtube.com/watch?v=${latestVideo.videoId}`)
            .setDescription(
              `Mirá el nuevo contenido en el canal de **${latestVideo.author}**`
            )
            .addFields(
              {
                name: "👁️ Visitas",
                value: latestVideo.viewCountText || "Desconocido",
                inline: true,
              },
              {
                name: "⏱️ Duración",
                value: latestVideo.durationText || "Desconocida",
                inline: true,
              },
              {
                name: "🗓️ Publicado",
                value: latestVideo.publishedText || "Desconocido",
                inline: true,
              }
            )
            .setImage(latestVideo.videoThumbnails[2].url)
            .setTimestamp()
            .setFooter({  
              text: "XiaineBot",
            });
            channel.send({ embeds: [embed] });
        //   console.log(latestVideo)
          // channel.send(`📢 **Nuevo video publicado:** ${latestVideo.title}\nhttps://www.youtube.com/watch?v=${latestVideo.videoId}`)
        } else {
          console.warn("⚠️ Canal no encontrado");
        }
      } else {
        console.log("✅ Ya se notificó este video");
      }
    } else {
      console.log("❌ No se encontraron videos");
    }
  } catch (error) {
    console.error("❌ Error comprobando canal", error);
  }
}

module.exports = checkNewVideo;
