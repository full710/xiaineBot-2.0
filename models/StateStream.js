const mongoose = require('mongoose')

const streamStateSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  live: { type: Boolean, default: false },
})

module.exports = mongoose.model('StreamState', streamStateSchema)