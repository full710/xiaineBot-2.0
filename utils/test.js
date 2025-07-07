const ytch = require('yt-channel-info');

async function test() {
    const options = {
        channelId: 'UCQ-EDQnt5NnSsrS78XmKiLQ', // canal de Xiani
        sortBy: 'newest',
        channelIdType: 0
    };

    try {
        const videos = await ytch.getChannelVideos(options);
        console.log("Videos:", videos);
    } catch (err) {
        console.error("Error al obtener videos:", err);
    }
}

test();