const mongoose = require('mongoose');

const roleMappingSchema = new mongoose.Schema({
  roleId: { type: String, default: null },
  displayName: { type: String, default: null },
}, { _id: false });

const serverConfigSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  name: { type: String, default: '' },
  icon: { type: String, default: null },
  joinedAt: { type: Date, default: Date.now },
  active: { type: Boolean, default: true },
  channels: {
    rules: { type: String, default: null },
    welcome: { type: String, default: null },
    notifications: { type: String, default: null },
    streams: { type: String, default: null },
    stats: { type: String, default: null },
    logs: { type: String, default: null },
    commands: { type: String, default: null },
  },
  roles: {
    notifications: { type: String, default: null },
  },
  roleMappings: {
    type: Map,
    of: roleMappingSchema,
    default: () => new Map(),
  },
  rulesMessageId: { type: String, default: null },
  rulesText: { type: String, default: null },
  rulesImageUrl: { type: String, default: null },
  integrations: {
    youtubeChannelId: { type: String, default: null },
    kickUsername: { type: String, default: null },
  },
  notifTemplates: {
    ytTitle: { type: String, default: null },
    ytDesc: { type: String, default: null },
    ytMention: { type: String, default: null },
    kickLiveTitle: { type: String, default: null },
    kickLiveDesc: { type: String, default: null },
    kickOfflineTitle: { type: String, default: null },
    kickOfflineDesc: { type: String, default: null },
    kickMention: { type: String, default: null },
  },
  features: {
    welcome: { type: Boolean, default: true },
    rules: { type: Boolean, default: true },
    levels: { type: Boolean, default: true },
    youtube: { type: Boolean, default: false },
    kick: { type: Boolean, default: false },
    streams: { type: Boolean, default: true },
    activity: { type: Boolean, default: true },
  },
  lastSetupRun: { type: Date, default: null },
});

module.exports = mongoose.model('ServerConfig', serverConfigSchema);
