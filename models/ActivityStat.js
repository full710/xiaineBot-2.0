const mongoose = require('mongoose');

const activityStatSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  date: { type: String, required: true },
  messages: { type: Number, default: 0 },
  activeUsers: [String],
  newMembers: { type: Number, default: 0 },
  leftMembers: { type: Number, default: 0 },
  channelStats: { type: Map, of: { name: String, count: Number }, default: {} },
  hourlyActivity: { type: [Number], default: () => Array(24).fill(0) },
  voiceMinutes: { type: Number, default: 0 },
});

activityStatSchema.index({ guildId: 1, date: 1 }, { unique: true });
activityStatSchema.index({ guildId: 1, date: -1 });

module.exports = mongoose.model('ActivityStat', activityStatSchema);
