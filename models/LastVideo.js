const mongoose = require('mongoose');

const lastVideoSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  lastVideoId: { type: String, default: null },
  lastVideoTitle: { type: String, default: null },
  lastVideoThumbnail: { type: String, default: null },
  lastVideoAuthor: { type: String, default: null },
  lastVideoDate: { type: Date, default: null },
});

module.exports = mongoose.model('LastVideo', lastVideoSchema);
