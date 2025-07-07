const ytch = require('yt-channel-info');
const fs = require('fs');
require('dotenv').config();

const lastVideoFile = './lastVideo.json';

function readLastVideoId() {
    try {
        const data = fs.readFileSync(lastVideoFile, 'utf8');
        const json = JSON.parse(data);
        return json.lastVideoId;
    } catch (err) {
        // Si no existe o hay error, asumimos que no hay último video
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
            channelId: 'UCl2KR0livVC0VGnc7-0b4Jg',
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

                const channel = await client.channels.fetch('1391832183324283092');
                if (channel) {
                    console.log("📢 Enviando notificación al canal...");
                    channel.send(`📢 **Nuevo video publicado:** ${latestVideo.title}\nhttps://www.youtube.com/watch?v=${latestVideo.videoId}`);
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
        console.error('❌ Error comprobando canal', error);
    }
}

module.exports = checkNewVideo;
