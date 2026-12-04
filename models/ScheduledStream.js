const mongoose = require('mongoose');

const scheduledStreamSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  title: { type: String, required: true },
  streamDate: { type: Date, required: true },
  notifyMinutesBefore: { type: [Number], default: [30] },
  channelId: { type: String, required: true },
  message: { type: String, default: '' },
  roleId: { type: String, default: null },
  streamUrl: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  status: { type: String, enum: ['scheduled', 'notified', 'live', 'cancelled'], default: 'scheduled' },
  notificationsSent: [{
    minutesBefore: Number,
    sentAt: Date,
  }],
  createdAt: { type: Date, default: Date.now },
});

scheduledStreamSchema.index({ guildId: 1, status: 1, streamDate: 1 });

module.exports = mongoose.model('ScheduledStream', scheduledStreamSchema);
