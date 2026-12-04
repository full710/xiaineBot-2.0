const { EmbedBuilder } = require('discord.js');
const ScheduledStream = require('../../models/ScheduledStream');

let schedulerInterval = null;

function startScheduler(client) {
  if (schedulerInterval) return;

  schedulerInterval = setInterval(async () => {
    try {
      await checkPendingNotifications(client);
    } catch (err) {
      console.error('❌ Error en streamScheduler:', err.message);
    }
  }, 30_000);

  checkPendingNotifications(client);
}

async function checkPendingNotifications(client) {
  const now = new Date();
  const streams = await ScheduledStream.find({
    status: 'scheduled',
    streamDate: { $gte: now },
  });

  for (const stream of streams) {
    for (const minBefore of stream.notifyMinutesBefore) {
      const alreadySent = stream.notificationsSent.some(n => n.minutesBefore === minBefore);
      if (alreadySent) continue;

      const notifyAt = new Date(stream.streamDate.getTime() - minBefore * 60_000);
      if (now >= notifyAt) {
        await sendStreamNotification(client, stream, minBefore);
      }
    }
  }

  const expired = await ScheduledStream.find({
    status: 'scheduled',
    streamDate: { $lt: new Date(now.getTime() - 60 * 60_000) },
  });
  for (const s of expired) {
    s.status = 'notified';
    await s.save();
  }
}

async function sendStreamNotification(client, stream, minutesBefore) {
  try {
    const channel = await client.channels.fetch(stream.channelId);
    if (!channel) return;

    const timeText = minutesBefore >= 60
      ? `${Math.floor(minutesBefore / 60)}h ${minutesBefore % 60}m`
      : `${minutesBefore} minutos`;

    const embed = new EmbedBuilder()
      .setColor('#FF0000')
      .setTitle(`🔴 ${stream.title}`)
      .setDescription(stream.message || `En **${timeText}** comenzamos stream!`)
      .setTimestamp(stream.streamDate)
      .setFooter({ text: 'XiaineBot - Stream programado' });

    if (stream.streamUrl) {
      embed.setURL(stream.streamUrl);
      embed.addFields({ name: '🔗 Link', value: `[Ver stream](${stream.streamUrl})`, inline: false });
    }

    if (stream.imageUrl) {
      embed.setImage(stream.imageUrl);
    }

    embed.addFields(
      { name: '⏰ Hora', value: `<t:${Math.floor(stream.streamDate.getTime() / 1000)}:t>`, inline: true },
      { name: '📅 Fecha', value: `<t:${Math.floor(stream.streamDate.getTime() / 1000)}:D>`, inline: true }
    );

    let content = '';
    if (stream.roleId) {
      content = `<@&${stream.roleId}> `;
    }
    content += `🔴 **En ${timeText} comenzamos!**`;

    await channel.send({ content, embeds: [embed] });

    stream.notificationsSent.push({ minutesBefore, sentAt: new Date() });
    if (stream.notificationsSent.length >= stream.notifyMinutesBefore.length) {
      stream.status = 'notified';
    }
    await stream.save();
  } catch (err) {
    console.error(`❌ Error enviando notificación de stream ${stream._id}:`, err.message);
  }
}

function stopScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}

module.exports = { startScheduler, stopScheduler };
