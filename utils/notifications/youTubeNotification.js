const ytch = require("yt-channel-info");
const { EmbedBuilder } = require("discord.js");
const LastVideo = require("../../models/LastVideo.js");
require("dotenv").config();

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

  
      let doc = await LastVideo.findOne({ guildId: process.env.GUILD_ID });

      if (!doc) {
        doc = await LastVideo.create({
          guildId: process.env.GUILD_ID,
          lastVideoId: latestVideo.videoId,
        });

        console.log("📌 No había registro, creado nuevo.");
        return; 
      }

      console.log("📝 Último video ID almacenado:", doc.lastVideoId);

      if (latestVideo.videoId !== doc.lastVideoId) {
        doc.lastVideoId = latestVideo.videoId;
        await doc.save();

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
            .setFooter({ text: "XiaineBot" });

          channel.send({ embeds: [embed], content : '@everyone' });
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
