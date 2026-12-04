const ActivityStat = require('../../models/ActivityStat');

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function getOrCreateToday(guildId) {
  const date = todayStr();
  let doc = await ActivityStat.findOne({ guildId, date });
  if (!doc) {
    doc = new ActivityStat({ guildId, date });
    await doc.save();
  }
  return doc;
}

async function trackMessage(message) {
  if (message.author.bot || !message.guild) return;
  const guildId = message.guild.id;

  try {
    const date = todayStr();
    const hour = new Date().getHours();
    const channelId = message.channel.id;
    const channelName = message.channel.name || channelId;
    const userId = message.author.id;

    await ActivityStat.findOneAndUpdate(
      { guildId, date },
      {
        $inc: {
          messages: 1,
          [`channelStats.${channelId}.count`]: 1,
          [`hourlyActivity.${hour}`]: 1,
        },
        $set: { [`channelStats.${channelId}.name`]: channelName },
        $addToSet: { activeUsers: userId },
        $setOnInsert: { guildId, date },
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error('❌ Error en trackMessage:', err.message);
  }
}

async function trackMemberJoin(member) {
  if (member.user.bot) return;
  try {
    const date = todayStr();
    await ActivityStat.findOneAndUpdate(
      { guildId: member.guild.id, date },
      { $inc: { newMembers: 1 }, $setOnInsert: { guildId: member.guild.id, date } },
      { upsert: true }
    );
  } catch (err) {
    console.error('❌ Error en trackMemberJoin:', err.message);
  }
}

async function trackMemberLeave(member) {
  if (member.user.bot) return;
  try {
    const date = todayStr();
    await ActivityStat.findOneAndUpdate(
      { guildId: member.guild.id, date },
      { $inc: { leftMembers: 1 }, $setOnInsert: { guildId: member.guild.id, date } },
      { upsert: true }
    );
  } catch (err) {
    console.error('❌ Error en trackMemberLeave:', err.message);
  }
}

const voiceSessions = new Map();

async function trackVoiceState(oldState, newState) {
  const member = newState.member || oldState.member;
  if (!member || member.user.bot) return;
  const guildId = (newState.guild || oldState.guild).id;
  const key = `${member.id}-${guildId}`;

  try {
    if (!oldState.channelId && newState.channelId) {
      voiceSessions.set(key, Date.now());
    } else if (oldState.channelId && !newState.channelId) {
      const joinedAt = voiceSessions.get(key);
      voiceSessions.delete(key);
      if (joinedAt) {
        const minutes = Math.round((Date.now() - joinedAt) / 60000);
        if (minutes > 0) {
          const date = todayStr();
          await ActivityStat.findOneAndUpdate(
            { guildId, date },
            { $inc: { voiceMinutes: minutes }, $setOnInsert: { guildId, date } },
            { upsert: true }
          );
        }
      }
    }
  } catch (err) {
    console.error('❌ Error en trackVoiceState:', err.message);
  }
}

module.exports = { trackMessage, trackMemberJoin, trackMemberLeave, trackVoiceState };
