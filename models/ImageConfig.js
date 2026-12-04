const mongoose = require('mongoose');

const imageEntrySchema = new mongoose.Schema({
  url: { type: String, required: true },
  category: { type: String, required: true },
  label: { type: String, required: true },
  defaultUrl: { type: String, required: true },
}, { _id: false });

const imageConfigSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  images: { type: Map, of: imageEntrySchema, default: {} },
});

module.exports = mongoose.model('ImageConfig', imageConfigSchema);
