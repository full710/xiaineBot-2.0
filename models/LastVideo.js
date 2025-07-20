const mongoose = require('mongoose');

const lastVideoSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  lastVideoId: { type: String, default: null }
});

module.exports = mongoose.model('LastVideo', lastVideoSchema);
