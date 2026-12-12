const express = require('express');
const Level = require('../models/Levels');
const LastVideo = require('../models/LastVideo');
const StreamState = require('../models/StateStream');
const ActivityStat = require('../models/ActivityStat');
const ScheduledStream = require('../models/ScheduledStream');
const ImageConfig = require('../models/ImageConfig');
const ServerConfig = require('../models/ServerConfig');
const rolesPorNivel = require('../utils/roles/rolesPorNivel');
const { DEFAULT_IMAGES, invalidateCache } = require('../utils/images/imageRegistry');

const BOT_PERMISSIONS = '303549520';

module.exports = (client) => {
  const router = express.Router();

  const DEFAULT_USER = 'xiaine';
  const DEFAULT_PASS = 'naomi1717';

  // ── Auth middleware ──
  router.use((req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No autorizado' });
    if (process.env.DASHBOARD_KEY && token === process.env.DASHBOARD_KEY) return next();
    if (token === DEFAULT_USER + ':' + DEFAULT_PASS) return next();
    return res.status(401).json({ error: 'No autorizado' });
  });

  function resolveGuild(req, res) {
    const guildId = req.query.guildId || req.headers['x-guild-id'];
    if (!guildId) { res.status(400).json({ error: 'guildId requerido' }); return null; }
    const guild = client.guilds.cache.get(guildId);
    return { guildId, guild };
  }

  router.get('/auth', (req, res) => res.json({ ok: true, bot: { avatar: client.user?.displayAvatarURL({ size: 256 }) || null, name: client.user?.username || 'XiaineBot' } }));

  // ══════════════════════════════════════
  //  SERVER MANAGEMENT
  // ══════════════════════════════════════

  router.get('/servers', async (req, res) => {
    try {
      const configs = await ServerConfig.find();
      const configMap = {};
      for (const c of configs) configMap[c.guildId] = c;

      const servers = [];
      for (const [id, guild] of client.guilds.cache) {
        const config = configMap[id];
        servers.push({
          guildId: id,
          name: guild.name,
          icon: guild.iconURL({ size: 128 }),
          memberCount: guild.memberCount,
          connected: true,
          configured: !!config,
          active: config?.active !== false,
          joinedAt: config?.joinedAt || guild.joinedAt,
          features: config?.features || {},
        });
      }

      for (const c of configs) {
        if (!client.guilds.cache.has(c.guildId)) {
          servers.push({
            guildId: c.guildId,
            name: c.name || 'Desconocido',
            icon: c.icon,
            memberCount: 0,
            connected: false,
            configured: true,
            active: c.active,
            joinedAt: c.joinedAt,
            features: c.features || {},
          });
        }
      }

      servers.sort((a, b) => (b.connected ? 1 : 0) - (a.connected ? 1 : 0) || a.name.localeCompare(b.name));
      res.json(servers);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/servers/invite', (req, res) => {
    const clientId = process.env.CLIENT_ID || client.user?.id;
    if (!clientId) return res.status(500).json({ error: 'CLIENT_ID no disponible' });
    const url = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=${BOT_PERMISSIONS}&scope=bot%20applications.commands`;
    res.json({ url });
  });

  router.get('/servers/:guildId', async (req, res) => {
    try {
      const { guildId } = req.params;
      const guild = client.guilds.cache.get(guildId);
      let config = await ServerConfig.findOne({ guildId });

      if (!config && guild) {
        config = new ServerConfig({ guildId, name: guild.name, icon: guild.iconURL({ size: 128 }) });
        await config.save();
      }

      res.json({
        guildId,
        name: guild?.name || config?.name || 'Desconocido',
        icon: guild?.iconURL({ size: 128 }) || config?.icon,
        memberCount: guild?.memberCount || 0,
        connected: !!guild,
        active: config?.active !== false,
        joinedAt: config?.joinedAt,
        channels: config?.channels || {},
        roles: config?.roles || {},
        integrations: config?.integrations || {},
        features: config?.features || {},
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/servers/:guildId/config', async (req, res) => {
    try {
      const { guildId } = req.params;
      const { channels, roles, integrations, features } = req.body;

      const guild = client.guilds.cache.get(guildId);

      if (channels && guild) {
        for (const [key, chId] of Object.entries(channels)) {
          if (chId && !guild.channels.cache.has(chId)) {
            return res.status(400).json({ error: `Canal ${key} (${chId}) no pertenece a este servidor` });
          }
        }
      }

      if (roles && guild) {
        for (const [key, roleId] of Object.entries(roles)) {
          if (roleId && !guild.roles.cache.has(roleId)) {
            return res.status(400).json({ error: `Rol ${key} (${roleId}) no pertenece a este servidor` });
          }
        }
      }

      const update = {};
      if (channels) {
        for (const [k, v] of Object.entries(channels)) update[`channels.${k}`] = v || null;
      }
      if (roles) {
        for (const [k, v] of Object.entries(roles)) update[`roles.${k}`] = v || null;
      }
      if (integrations) {
        for (const [k, v] of Object.entries(integrations)) update[`integrations.${k}`] = v || null;
      }
      if (features) {
        for (const [k, v] of Object.entries(features)) update[`features.${k}`] = !!v;
      }

      const config = await ServerConfig.findOneAndUpdate(
        { guildId },
        { $set: update },
        { new: true, upsert: true }
      );

      res.json(config);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/servers/:guildId', async (req, res) => {
    try {
      await ServerConfig.findOneAndUpdate({ guildId: req.params.guildId }, { $set: { active: false } });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/servers/:guildId/leave', async (req, res) => {
    try {
      const { guildId } = req.params;
      const guild = client.guilds.cache.get(guildId);
      if (guild) await guild.leave();
      await ServerConfig.findOneAndDelete({ guildId });
      await Level.deleteMany({ guildId });
      await LastVideo.deleteMany({ guildId });
      await StreamState.deleteMany({ guildId });
      await ActivityStat.deleteMany({ guildId });
      await ScheduledStream.deleteMany({ guildId });
      await ImageConfig.deleteMany({ guildId });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  STATS
  // ══════════════════════════════════════

  router.get('/stats', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const totalUsers = await Level.countDocuments({ guildId });
      const topUser = await Level.findOne({ guildId }).sort({ level: -1, xp: -1 });
      const streamState = await StreamState.findOne({ guildId });

      res.json({
        guild: guild ? { name: guild.name, memberCount: guild.memberCount, icon: guild.iconURL({ size: 128 }) } : null,
        bot: { uptime: client.uptime, ping: client.ws.ping, ready: client.isReady(), avatar: client.user?.displayAvatarURL({ size: 256 }) || null, name: client.user?.username || 'XiaineBot' },
        levels: {
          totalUsers,
          topUser: topUser ? { username: topUser.username, level: topUser.level, xp: topUser.xp, userId: topUser.userId } : null,
        },
        stream: { live: streamState?.live || false },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  USERS
  // ══════════════════════════════════════

  router.get('/users', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId } = r;
      const { search, page = 1, limit = 20 } = req.query;
      const query = { guildId };
      if (search) query.username = { $regex: search, $options: 'i' };

      const total = await Level.countDocuments(query);
      const users = await Level.find(query).sort({ level: -1, xp: -1 }).skip((page - 1) * limit).limit(Number(limit));
      res.json({ users, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/users/:userId', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const { level, xp, username } = req.body;
      const update = {};
      if (level !== undefined) update.level = Math.max(1, Number(level));
      if (xp !== undefined) update.xp = Math.max(0, Number(xp));
      if (username !== undefined) update.username = String(username);

      const user = await Level.findOneAndUpdate({ userId: req.params.userId, guildId }, { $set: update }, { new: true });
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

      if (update.level !== undefined && guild) {
        try {
          const member = await guild.members.fetch(req.params.userId);
          if (member) {
            const asignarRol = require('../events/roles/asignarRol');
            await asignarRol(member, update.level);
          }
        } catch (_) {}
      }

      res.json(user);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/users/:userId', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const result = await Level.deleteOne({ userId: req.params.userId, guildId: r.guildId });
      res.json({ ok: true, deleted: result.deletedCount });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/members/sync', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      if (!guild) return res.status(400).json({ error: 'Servidor no accesible' });
      await guild.members.fetch();
      const members = guild.members.cache.filter(m => !m.user.bot);
      let created = 0, updated = 0, existing = 0;
      for (const [, member] of members) {
        const doc = await Level.findOne({ userId: member.id, guildId });
        if (!doc) {
          await Level.create({ userId: member.id, guildId, username: member.user.username, xp: 0, level: 1 });
          created++;
        } else {
          if (doc.username !== member.user.username) { doc.username = member.user.username; await doc.save(); updated++; }
          existing++;
        }
      }
      const totalRecords = await Level.countDocuments({ guildId });
      res.json({ ok: true, created, updated, existing, totalMembers: members.size, totalRecords });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/members/stats', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const totalRecords = await Level.countDocuments({ guildId });
      let totalMembers = null;
      if (guild) {
        await guild.members.fetch();
        totalMembers = guild.members.cache.filter(m => !m.user.bot).size;
      }
      res.json({ totalRecords, totalMembers });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/roles', (req, res) => res.json(rolesPorNivel));

  // ══════════════════════════════════════
  //  NOTIFICATIONS
  // ══════════════════════════════════════

  router.get('/notifications', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId } = r;
      const config = await ServerConfig.findOne({ guildId });
      const lastVideo = await LastVideo.findOne({ guildId });
      const streamState = await StreamState.findOne({ guildId });

      const ytChannelId = config?.integrations?.youtubeChannelId;
      const kickUsername = config?.integrations?.kickUsername;

      res.json({
        youtube: {
          enabled: !!config?.features?.youtube,
          channelId: ytChannelId || null,
          lastVideoId: lastVideo?.lastVideoId || null,
          lastVideoTitle: lastVideo?.lastVideoTitle || null,
          lastVideoThumbnail: lastVideo?.lastVideoThumbnail || (lastVideo?.lastVideoId ? `https://img.youtube.com/vi/${lastVideo.lastVideoId}/mqdefault.jpg` : null),
          lastVideoAuthor: lastVideo?.lastVideoAuthor || null,
          lastVideoDate: lastVideo?.lastVideoDate || null,
          lastVideoUrl: lastVideo?.lastVideoId ? `https://www.youtube.com/watch?v=${lastVideo.lastVideoId}` : null,
        },
        kick: {
          enabled: !!config?.features?.kick,
          username: kickUsername || null,
          live: streamState?.live || false,
          channelUrl: kickUsername ? `https://kick.com/${kickUsername}` : null,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/notifications/youtube', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      const checkNewVideo = require('../utils/notifications/youTubeNotification');
      await checkNewVideo(client, config);

      const doc = await LastVideo.findOne({ guildId: r.guildId });
      if (doc && doc.lastVideoId && !doc.lastVideoTitle) {
        const ytChannelId = config?.integrations?.youtubeChannelId;
        if (ytChannelId) {
          try {
            const fetchYTRSS = require('../utils/notifications/youTubeNotification').fetchRSS;
            const https = require('https');
            const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(ytChannelId)}`;
            const rssData = await new Promise((resolve, reject) => {
              https.get(rssUrl, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => resolve(d)); }).on('error', reject);
            });
            const block = rssData.split('<entry>').find(b => b.includes(doc.lastVideoId));
            if (block) {
              doc.lastVideoTitle = block.match(/<title>(.*?)<\/title>/)?.[1] || null;
              doc.lastVideoThumbnail = block.match(/<media:thumbnail url="(.*?)"/)?.[1] || `https://img.youtube.com/vi/${doc.lastVideoId}/maxresdefault.jpg`;
              doc.lastVideoAuthor = block.match(/<author>[\s\S]*?<name>(.*?)<\/name>/)?.[1] || null;
              doc.lastVideoDate = block.match(/<published>(.*?)<\/published>/)?.[1] ? new Date(block.match(/<published>(.*?)<\/published>/)[1]) : null;
              await doc.save();
            }
          } catch (rssErr) { console.error('❌ Error enriqueciendo datos de video YT:', rssErr.message); }
        }
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/notifications/templates', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      const t = config?.notifTemplates || {};
      res.json({
        ytTitle: t.ytTitle || null,
        ytDesc: t.ytDesc || null,
        ytMention: t.ytMention || null,
        kickLiveTitle: t.kickLiveTitle || null,
        kickLiveDesc: t.kickLiveDesc || null,
        kickOfflineTitle: t.kickOfflineTitle || null,
        kickOfflineDesc: t.kickOfflineDesc || null,
        kickMention: t.kickMention || null,
        defaults: {
          ytTitle: '🎬 **{title}**',
          ytDesc: 'Mira el nuevo contenido de **{author}**',
          ytMention: '@everyone',
          kickLiveTitle: '🔴 EN VIVO: {title}',
          kickLiveDesc: '**{username}** esta transmitiendo en vivo. Unite ahora!',
          kickOfflineTitle: '⚫ El canal esta OFFLINE',
          kickOfflineDesc: '**{username}** no esta transmitiendo en este momento.',
          kickMention: '@everyone',
        },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/notifications/templates', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { ytTitle, ytDesc, ytMention, kickLiveTitle, kickLiveDesc, kickOfflineTitle, kickOfflineDesc, kickMention } = req.body;
      const update = {};
      if (ytTitle !== undefined) update['notifTemplates.ytTitle'] = ytTitle || null;
      if (ytDesc !== undefined) update['notifTemplates.ytDesc'] = ytDesc || null;
      if (ytMention !== undefined) update['notifTemplates.ytMention'] = ytMention || null;
      if (kickLiveTitle !== undefined) update['notifTemplates.kickLiveTitle'] = kickLiveTitle || null;
      if (kickLiveDesc !== undefined) update['notifTemplates.kickLiveDesc'] = kickLiveDesc || null;
      if (kickOfflineTitle !== undefined) update['notifTemplates.kickOfflineTitle'] = kickOfflineTitle || null;
      if (kickOfflineDesc !== undefined) update['notifTemplates.kickOfflineDesc'] = kickOfflineDesc || null;
      if (kickMention !== undefined) update['notifTemplates.kickMention'] = kickMention || null;
      if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Nada que actualizar' });
      await ServerConfig.findOneAndUpdate({ guildId: r.guildId }, { $set: update }, { upsert: true });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/notifications/kick', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      const checkKick = require('../utils/notifications/kickNotification');
      await checkKick(client, config);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/notifications/youtube/republish', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      if (!config?.features?.youtube) return res.status(400).json({ error: 'YouTube no esta activado' });
      const notifChannelId = config.channels?.notifications;
      if (!notifChannelId) return res.status(400).json({ error: 'Canal de notificaciones no configurado' });
      const doc = await LastVideo.findOne({ guildId: r.guildId });
      if (!doc?.lastVideoId) return res.status(400).json({ error: 'No hay video guardado para republicar' });
      const channel = await client.channels.fetch(notifChannelId).catch(() => null);
      if (!channel) return res.status(400).json({ error: 'Canal de notificaciones no accesible' });
      const { EmbedBuilder } = require('discord.js');
      const t = config.notifTemplates || {};
      const embedTitle = (t.ytTitle || '🎬 **{title}**').replace(/{title}/g, doc.lastVideoTitle || 'Sin titulo').replace(/{author}/g, doc.lastVideoAuthor || 'Canal');
      const embedDesc = (t.ytDesc || 'Mira el nuevo contenido de **{author}**').replace(/{title}/g, doc.lastVideoTitle || 'Sin titulo').replace(/{author}/g, doc.lastVideoAuthor || 'Canal');
      const mention = t.ytMention || '@everyone';
      const embed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle(embedTitle)
        .setURL('https://www.youtube.com/watch?v=' + doc.lastVideoId)
        .setDescription(embedDesc)
        .setImage(doc.lastVideoThumbnail || 'https://img.youtube.com/vi/' + doc.lastVideoId + '/maxresdefault.jpg')
        .setTimestamp(doc.lastVideoDate || new Date())
        .setFooter({ text: 'XiaineBot - YouTube' });
      await channel.send({ embeds: [embed], content: mention });
      res.json({ ok: true, videoTitle: doc.lastVideoTitle });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/notifications/kick/republish', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      if (!config?.features?.kick) return res.status(400).json({ error: 'Kick no esta activado' });
      const username = config.integrations?.kickUsername;
      if (!username) return res.status(400).json({ error: 'Kick username no configurado' });
      const notifChannelId = config.channels?.notifications;
      if (!notifChannelId) return res.status(400).json({ error: 'Canal de notificaciones no configurado' });
      const channel = await client.channels.fetch(notifChannelId).catch(() => null);
      if (!channel) return res.status(400).json({ error: 'Canal de notificaciones no accesible' });
      const https = require('https');
      const data = await new Promise((resolve, reject) => {
        const opts = { hostname: 'kick.com', path: '/api/v2/channels/' + encodeURIComponent(username), headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' } };
        https.get(opts, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject);
      });
      const { EmbedBuilder } = require('discord.js');
      const t = config.notifTemplates || {};
      const isLive = data.livestream?.is_live === true;
      if (isLive) {
        const streamTitle = data.livestream.session_title || 'Sin titulo';
        const liveTitle = (t.kickLiveTitle || '🔴 EN VIVO: {title}').replace(/{title}/g, streamTitle).replace(/{username}/g, data.user.username);
        const liveDesc = (t.kickLiveDesc || '**{username}** esta transmitiendo en vivo. Unite ahora!').replace(/{title}/g, streamTitle).replace(/{username}/g, data.user.username);
        const mention = t.kickMention || '@everyone';
        const embed = new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle(liveTitle)
          .setURL('https://kick.com/' + username)
          .setImage(data.banner_image?.url || null)
          .setDescription(liveDesc)
          .addFields(
            { name: '👁️ Espectadores', value: String(data.livestream.viewer_count ?? 'Desconocido'), inline: true },
            { name: '🎮 Categoria', value: data.recent_categories?.[0]?.name || 'Sin categoria', inline: true },
            { name: '🔗 Link', value: '[Ver stream](https://kick.com/' + username + ')', inline: false }
          )
          .setTimestamp()
          .setFooter({ text: 'XiaineBot - Kick' });
        await channel.send({ content: mention, embeds: [embed] });
        res.json({ ok: true, status: 'live', title: streamTitle });
      } else {
        const offTitle = (t.kickOfflineTitle || '⚫ El canal esta OFFLINE').replace(/{username}/g, data.user?.username || username);
        const offDesc = (t.kickOfflineDesc || '**{username}** no esta transmitiendo en este momento.').replace(/{username}/g, data.user?.username || username);
        const embed = new EmbedBuilder()
          .setColor('#808080')
          .setTitle(offTitle)
          .setURL('https://kick.com/' + username)
          .setDescription(offDesc)
          .addFields({ name: '🔗 Canal', value: '[Visitar canal](https://kick.com/' + username + ')', inline: false })
          .setTimestamp()
          .setFooter({ text: 'XiaineBot - Kick' });
        await channel.send({ embeds: [embed] });
        res.json({ ok: true, status: 'offline' });
      }
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  CHANNELS & ROLES
  // ══════════════════════════════════════

  router.get('/channels', (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      if (!r.guild) return res.json([]);
      const channels = r.guild.channels.cache
        .filter(c => c.isTextBased() && !c.isThread())
        .map(c => ({ id: c.id, name: c.name, type: c.type }))
        .sort((a, b) => a.name.localeCompare(b.name));
      res.json(channels);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/channels/:channelId/message', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { content } = req.body;
      if (!content?.trim()) return res.status(400).json({ error: 'Mensaje vacio' });
      if (content.length > 2000) return res.status(400).json({ error: 'Mensaje demasiado largo (max 2000)' });
      if (r.guild && !r.guild.channels.cache.has(req.params.channelId)) {
        return res.status(400).json({ error: 'Canal no pertenece a este servidor' });
      }
      const channel = await client.channels.fetch(req.params.channelId);
      if (!channel) return res.status(404).json({ error: 'Canal no encontrado' });
      await channel.send(content);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const CHANNEL_DEFINITIONS = [
    { key: 'rules', name: 'reglas', topic: 'Reglas del servidor' },
    { key: 'welcome', name: 'bienvenida', topic: 'Mensajes de bienvenida' },
    { key: 'notifications', name: 'notificaciones', topic: 'Notificaciones de YouTube y Kick' },
    { key: 'streams', name: 'streams', topic: 'Avisos de streams programados' },
    { key: 'logs', name: 'logs-bot', topic: 'Logs del bot' },
  ];

  router.post('/channels/create-missing', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      if (!guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });
      if (!guild.members.me.permissions.has('ManageChannels')) {
        return res.status(403).json({ error: 'El bot no tiene permiso "Manage Channels"' });
      }

      const config = await ServerConfig.findOne({ guildId }) || new ServerConfig({ guildId });
      const results = [];

      let category = guild.channels.cache.find(c => c.type === 4 && c.name.toLowerCase().includes('xiaine'));
      if (!category) {
        category = await guild.channels.create({ name: 'XiaineBot', type: 4, reason: 'Categoria creada desde el dashboard de XiaineBot' });
        results.push({ key: '_category', name: 'XiaineBot', status: 'created' });
      }

      for (const def of CHANNEL_DEFINITIONS) {
        const existingId = config.channels?.[def.key];
        if (existingId && guild.channels.cache.has(existingId)) {
          results.push({ key: def.key, name: def.name, status: 'exists', channelId: existingId });
          continue;
        }

        const byName = guild.channels.cache.find(c => c.isTextBased() && !c.isThread() && c.name === def.name.replace(/^.+-/, '').trim());
        if (byName) {
          await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`channels.${def.key}`]: byName.id } }, { upsert: true });
          results.push({ key: def.key, name: byName.name, status: 'linked', channelId: byName.id });
          continue;
        }

        try {
          const created = await guild.channels.create({
            name: def.name,
            type: 0,
            topic: def.topic,
            parent: category.id,
            reason: 'Creado desde el dashboard de XiaineBot',
          });
          await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`channels.${def.key}`]: created.id } }, { upsert: true });
          results.push({ key: def.key, name: def.name, status: 'created', channelId: created.id });
        } catch (err) {
          results.push({ key: def.key, name: def.name, status: 'error', error: err.message });
        }
      }

      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/guild-roles', (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      if (!r.guild) return res.json([]);
      const roles = r.guild.roles.cache
        .filter(r => r.name !== '@everyone')
        .map(r => ({ id: r.id, name: r.name, color: r.hexColor }))
        .sort((a, b) => a.name.localeCompare(b.name));
      res.json(roles);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  SLASH COMMANDS
  // ══════════════════════════════════════

  const { loadLocalCommands, getRegisteredCommands, syncCommandsToGuild, getCommandStatus } = require('../utils/commands/commandSync');

  router.get('/commands', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const local = loadLocalCommands();
      const registered = await getRegisteredCommands(client, r.guildId);
      const status = getCommandStatus(local, registered);
      const localNames = local.map(c => c.name);
      const allRegistered = [...registered.guild.map(c => ({ ...c, scope: 'guild' })), ...registered.global.map(c => ({ ...c, scope: 'global' }))];
      const orphaned = allRegistered.filter(c => !localNames.includes(c.name));
      res.json({ commands: status, registered, orphaned, error: registered.error || null });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/commands/sync', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      if (!r.guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });
      const results = await syncCommandsToGuild(client, r.guildId);
      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/commands/:commandId', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      if (!r.guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });
      const { commandId } = req.params;
      const { scope } = req.query;
      if (scope === 'global') {
        await client.application.commands.delete(commandId);
      } else {
        await r.guild.commands.delete(commandId);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  ROLE MANAGEMENT (expanded)
  // ══════════════════════════════════════

  const { ROLE_DEFINITIONS } = require('../utils/roles/roleDefinitions');

  router.get('/roles/managed', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const config = await ServerConfig.findOne({ guildId });
      const mappings = config?.roleMappings || new Map();

      const result = ROLE_DEFINITIONS.map(def => {
        const mapping = mappings.get(def.key);
        let discordRole = null;
        let status = 'missing';
        let memberCount = 0;
        let position = -1;
        let canManage = false;

        if (mapping?.roleId && guild) {
          discordRole = guild.roles.cache.get(mapping.roleId);
        }
        if (!discordRole && guild) {
          discordRole = guild.roles.cache.find(ro => ro.name === def.defaultName);
        }

        if (discordRole) {
          status = 'active';
          memberCount = discordRole.members.size;
          position = discordRole.position;
          const botMember = guild.members.me;
          canManage = botMember && botMember.roles.highest.position > discordRole.position;
        }

        return {
          key: def.key,
          defaultName: def.defaultName,
          displayName: mapping?.displayName || def.defaultName,
          description: def.description,
          color: discordRole?.hexColor || def.color,
          defaultColor: def.color,
          roleId: discordRole?.id || null,
          status,
          memberCount,
          position,
          canManage,
          levelRole: def.levelRole,
          nivelMin: def.nivelMin,
          nivelMax: def.nivelMax,
          imagen: def.imagen,
        };
      });

      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/roles/create-missing', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      if (!guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });
      if (!guild.members.me.permissions.has('ManageRoles')) {
        return res.status(403).json({ error: 'El bot no tiene permiso "Manage Roles"' });
      }

      const config = await ServerConfig.findOne({ guildId });
      const mappings = config?.roleMappings || new Map();
      const results = [];

      const botHighest = guild.members.me.roles.highest.position;
      const createdRoles = [];

      for (const def of ROLE_DEFINITIONS) {
        const mapping = mappings.get(def.key);
        let existing = mapping?.roleId ? guild.roles.cache.get(mapping.roleId) : null;
        if (!existing) existing = guild.roles.cache.find(ro => ro.name === def.defaultName);

        if (existing) {
          results.push({ key: def.key, name: existing.name, status: 'exists', roleId: existing.id });
          await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`roleMappings.${def.key}`]: { roleId: existing.id, displayName: mappings.get(def.key)?.displayName || def.defaultName } } });
          continue;
        }
        try {
          const created = await guild.roles.create({
            name: def.defaultName,
            color: def.color,
            reason: 'Creado automaticamente desde el dashboard de XiaineBot',
          });
          createdRoles.push(created);
          await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`roleMappings.${def.key}`]: { roleId: created.id, displayName: def.defaultName } } });
          results.push({ key: def.key, name: def.defaultName, status: 'created', roleId: created.id });
        } catch (err) {
          results.push({ key: def.key, name: def.defaultName, status: 'error', error: err.message });
        }
      }

      if (createdRoles.length > 0) {
        try {
          await guild.roles.setPositions(createdRoles.map((r, i) => ({ id: r.id, position: Math.max(1, botHighest - 1 - i) })));
        } catch (posErr) { console.error('❌ Error posicionando roles creados:', posErr.message); }
      }

      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/roles/managed/:key', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const { key } = req.params;
      const def = ROLE_DEFINITIONS.find(d => d.key === key);
      if (!def) return res.status(404).json({ error: 'Rol no definido' });

      const { name, color, displayName, roleId } = req.body;
      const config = await ServerConfig.findOne({ guildId });
      const mapping = config?.roleMappings?.get(key) || {};
      const currentRoleId = roleId || mapping.roleId;

      if (guild && currentRoleId) {
        const role = guild.roles.cache.get(currentRoleId);
        if (role) {
          const changes = {};
          if (name && name !== role.name) changes.name = name;
          if (color && color !== role.hexColor) changes.color = color;
          if (Object.keys(changes).length > 0) {
            await role.edit({ ...changes, reason: 'Editado desde el dashboard de XiaineBot' });
          }
        }
      }

      const update = {};
      if (currentRoleId) update[`roleMappings.${key}.roleId`] = currentRoleId;
      if (displayName !== undefined) update[`roleMappings.${key}.displayName`] = displayName;
      if (Object.keys(update).length > 0) {
        await ServerConfig.findOneAndUpdate({ guildId }, { $set: update }, { upsert: true });
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/roles/managed/:key/association', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { key } = req.params;
      await ServerConfig.findOneAndUpdate({ guildId: r.guildId }, { $unset: { [`roleMappings.${key}`]: 1 } });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  DEFAULT CONFIGURATION WIZARD
  // ══════════════════════════════════════

  router.post('/setup/run', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      if (!guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });

      const config = await ServerConfig.findOne({ guildId }) || new ServerConfig({ guildId });
      const stages = [];

      // ── STAGE 1: DIAGNOSTICS ──
      const stage1 = { name: 'Diagnostico del servidor', status: 'ok', details: [] };
      stage1.details.push({ check: 'Conexion Discord', ok: client.isReady() });
      stage1.details.push({ check: 'Permisos: ManageRoles', ok: guild.members.me.permissions.has('ManageRoles') });
      stage1.details.push({ check: 'Permisos: ManageChannels', ok: guild.members.me.permissions.has('ManageChannels') });
      stage1.details.push({ check: 'Permisos: SendMessages', ok: guild.members.me.permissions.has('SendMessages') });
      stage1.details.push({ check: 'Intent: GuildMembers', ok: true });
      const mongoOk = require('mongoose').connection.readyState === 1;
      stage1.details.push({ check: 'Base de datos MongoDB', ok: mongoOk });

      const local = loadLocalCommands().filter(c => !c.error);
      const registered = await getRegisteredCommands(client, guildId);
      const allRegistered = [...registered.guild, ...registered.global];
      const missingCmds = local.filter(c => !allRegistered.find(r => r.name === c.name));
      stage1.details.push({ check: 'Comandos slash', ok: missingCmds.length === 0, detail: missingCmds.length > 0 ? `${missingCmds.length} comandos faltantes` : `${local.length} comandos registrados` });

      if (stage1.details.some(d => !d.ok)) stage1.status = 'warning';
      stages.push(stage1);

      // Sync commands if missing
      if (missingCmds.length > 0) {
        await syncCommandsToGuild(client, guildId).catch(err => console.error('❌ syncCommands en setup:', err.message));
        stage1.details.find(d => d.check === 'Comandos slash').detail = `Sincronizados ${local.length} comandos`;
        stage1.details.find(d => d.check === 'Comandos slash').ok = true;
      }

      // ── STAGE 2: ROLES ──
      const stage2 = { name: 'Roles predeterminados', status: 'ok', details: [] };
      const mappings = config.roleMappings || new Map();

      const setupBotHighest = guild.members.me.roles.highest.position;
      const setupCreatedRoles = [];

      for (const def of ROLE_DEFINITIONS) {
        const mapping = mappings.get(def.key);
        let role = mapping?.roleId ? guild.roles.cache.get(mapping.roleId) : null;
        if (!role) role = guild.roles.cache.find(ro => ro.name === def.defaultName);

        if (role) {
          stage2.details.push({ role: def.defaultName, action: 'exists', roleId: role.id });
          await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`roleMappings.${def.key}`]: { roleId: role.id, displayName: mapping?.displayName || def.defaultName } } });
        } else if (guild.members.me.permissions.has('ManageRoles')) {
          try {
            const created = await guild.roles.create({ name: def.defaultName, color: def.color, reason: 'Configuracion inicial de XiaineBot' });
            setupCreatedRoles.push(created);
            stage2.details.push({ role: def.defaultName, action: 'created', roleId: created.id });
            await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`roleMappings.${def.key}`]: { roleId: created.id, displayName: def.defaultName } } });
          } catch (err) {
            stage2.details.push({ role: def.defaultName, action: 'error', error: err.message });
            stage2.status = 'error';
          }
        } else {
          stage2.details.push({ role: def.defaultName, action: 'no_permission' });
          stage2.status = 'error';
        }
      }

      if (setupCreatedRoles.length > 0) {
        try {
          await guild.roles.setPositions(setupCreatedRoles.map((r, i) => ({ id: r.id, position: Math.max(1, setupBotHighest - 1 - i) })));
        } catch (posErr) { console.error('❌ Error posicionando roles en setup:', posErr.message); }
      }
      stages.push(stage2);

      // ── STAGE 2B: CHANNELS ──
      const stageChannels = { name: 'Canales predeterminados', status: 'ok', details: [] };
      if (!guild.members.me.permissions.has('ManageChannels')) {
        stageChannels.status = 'error';
        stageChannels.details.push({ channel: 'Permisos', action: 'no_permission', message: 'El bot no tiene permiso ManageChannels' });
      } else {
        const chConfig = await ServerConfig.findOne({ guildId }) || config;
        let category = guild.channels.cache.find(c => c.type === 4 && c.name.toLowerCase().includes('xiaine'));
        if (!category) {
          try {
            category = await guild.channels.create({ name: 'XiaineBot', type: 4, reason: 'Categoria para canales de XiaineBot' });
          } catch (catErr) {
            stageChannels.status = 'warning';
            stageChannels.details.push({ channel: 'Categoria XiaineBot', action: 'error', error: catErr.message });
          }
        }
        for (const def of CHANNEL_DEFINITIONS) {
          const existingId = chConfig.channels?.[def.key];
          if (existingId && guild.channels.cache.has(existingId)) {
            stageChannels.details.push({ channel: def.name, action: 'exists', channelId: existingId });
            continue;
          }
          const byName = guild.channels.cache.find(c => c.isTextBased() && !c.isThread() && c.name === def.name);
          if (byName) {
            await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`channels.${def.key}`]: byName.id } }, { upsert: true });
            stageChannels.details.push({ channel: def.name, action: 'linked', channelId: byName.id });
            continue;
          }
          try {
            const created = await guild.channels.create({ name: def.name, type: 0, topic: def.topic, parent: category?.id, reason: 'Configuracion inicial de XiaineBot' });
            await ServerConfig.findOneAndUpdate({ guildId }, { $set: { [`channels.${def.key}`]: created.id } }, { upsert: true });
            stageChannels.details.push({ channel: def.name, action: 'created', channelId: created.id });
          } catch (chErr) {
            stageChannels.details.push({ channel: def.name, action: 'error', error: chErr.message });
            stageChannels.status = 'error';
          }
        }
      }
      stages.push(stageChannels);

      // ── STAGE 3: USER DATABASE ──
      const stage3 = { name: 'Base de datos de usuarios', status: 'ok', details: [] };
      try {
        await guild.members.fetch();
        const members = guild.members.cache.filter(m => !m.user.bot);
        let created = 0, existing = 0, updated = 0;

        for (const [, member] of members) {
          const data = { userId: member.id, guildId };
          const exists = await Level.findOne(data);
          if (!exists) {
            await Level.create({ ...data, username: member.user.username, xp: 0, level: 1 });
            created++;
          } else {
            if (exists.username !== member.user.username) {
              exists.username = member.user.username;
              await exists.save();
              updated++;
            }
            existing++;
          }
        }

        stage3.details.push({ total: members.size, created, existing, updated });
      } catch (err) {
        stage3.status = 'error';
        stage3.details.push({ error: err.message });
      }
      stages.push(stage3);

      // ── STAGE 4: RULES CHANNEL ──
      const stage4 = { name: 'Canal de reglas', status: 'ok', details: [] };
      const freshConfig = await ServerConfig.findOne({ guildId });
      const rulesChId = freshConfig?.channels?.rules;
      if (!rulesChId) {
        stage4.status = 'skipped';
        stage4.details.push({ action: 'no_channel', message: 'Canal de reglas no configurado' });
      } else {
        const rulesChannel = guild.channels.cache.get(rulesChId);
        if (!rulesChannel) {
          stage4.status = 'error';
          stage4.details.push({ action: 'channel_not_found', channelId: rulesChId });
        } else {
          try {
            let existingMsg = null;
            if (freshConfig.rulesMessageId) {
              existingMsg = await rulesChannel.messages.fetch(freshConfig.rulesMessageId).catch(() => null);
            }
            if (!existingMsg) {
              const msgs = await rulesChannel.messages.fetch({ limit: 20 });
              existingMsg = msgs.find(m => m.author.id === client.user.id && m.embeds.length > 0 && m.embeds[0].title?.includes('REGLAS'));
            }

            if (existingMsg) {
              stage4.details.push({ action: 'exists', messageId: existingMsg.id });
              await ServerConfig.findOneAndUpdate({ guildId }, { $set: { rulesMessageId: existingMsg.id } });
            } else {
              const { EmbedBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
              const rulesText = freshConfig.rulesText || process.env.REGLAS || 'Reglas del servidor - Por configurar';
              const defaultImg = require('../utils/images/imagesURL.js')['card-reglas'];
              const imgUrl = freshConfig.rulesImageUrl || defaultImg;
              const attachment = new AttachmentBuilder(imgUrl, { name: 'imagen_reglas.jpg' });
              const embed = new EmbedBuilder().setImage('attachment://imagen_reglas.jpg').setTitle('📕 | REGLAS GENERALES').setColor(0x9d2c2d).setDescription(rulesText);
              const btn = new ButtonBuilder().setCustomId('aceptar_reglas').setLabel('✅🖤 Acepto las reglas').setStyle(ButtonStyle.Secondary);
              const row = new ActionRowBuilder().addComponents(btn);
              const sent = await rulesChannel.send({ files: [attachment], embeds: [embed], components: [row] });
              await ServerConfig.findOneAndUpdate({ guildId }, { $set: { rulesMessageId: sent.id } });
              stage4.details.push({ action: 'published', messageId: sent.id });
            }
          } catch (err) {
            stage4.status = 'error';
            stage4.details.push({ action: 'error', error: err.message });
          }
        }
      }
      stages.push(stage4);

      // ── STAGE 5: YOUTUBE ──
      const stage5 = { name: 'Ultimo video de YouTube', status: 'ok', details: [] };
      const ytConfig = await ServerConfig.findOne({ guildId });
      const ytEnabled = ytConfig?.features?.youtube;
      const ytChannelId = ytConfig?.integrations?.youtubeChannelId;
      const notifChId = ytConfig?.channels?.notifications;

      if (!ytEnabled || !ytChannelId) {
        stage5.status = 'skipped';
        stage5.details.push({ action: 'disabled', message: !ytEnabled ? 'YouTube deshabilitado' : 'Sin Channel ID' });
      } else if (!notifChId) {
        stage5.status = 'skipped';
        stage5.details.push({ action: 'no_channel', message: 'Sin canal de notificaciones' });
      } else {
        try {
          const checkNewVideo = require('../utils/notifications/youTubeNotification');
          const ytResults = await checkNewVideo(client, ytConfig);
          const r5 = ytResults?.[0];
          stage5.details.push({ status: r5?.status || 'unknown', error: r5?.error || null });
          if (r5?.status === 'error') stage5.status = 'error';
        } catch (err) {
          stage5.status = 'error';
          stage5.details.push({ action: 'error', error: err.message });
        }
      }
      stages.push(stage5);

      // ── STAGE 6: KICK STREAM ──
      const stage6 = { name: 'Estado del stream', status: 'ok', details: [] };
      const kickEnabled = ytConfig?.features?.kick;
      const kickUser = ytConfig?.integrations?.kickUsername;

      if (!kickEnabled || !kickUser) {
        stage6.status = 'skipped';
        stage6.details.push({ action: 'disabled', message: !kickEnabled ? 'Kick deshabilitado' : 'Sin Kick username' });
      } else if (!notifChId) {
        stage6.status = 'skipped';
        stage6.details.push({ action: 'no_channel', message: 'Sin canal de notificaciones' });
      } else {
        try {
          const checkKick = require('../utils/notifications/kickNotification');
          const kickResults = await checkKick(client, ytConfig);
          const r6 = kickResults?.[0];
          const streamState = await require('../models/StateStream').findOne({ guildId });
          stage6.details.push({ status: r6?.status || 'unknown', live: streamState?.live || false, error: r6?.error || null });
          if (r6?.status === 'error') stage6.status = 'error';
        } catch (err) {
          stage6.status = 'error';
          stage6.details.push({ action: 'error', error: err.message });
        }
      }
      stages.push(stage6);

      await ServerConfig.findOneAndUpdate({ guildId }, { $set: { lastSetupRun: new Date() } });

      const summary = {
        ok: stages.filter(s => s.status === 'ok').length,
        warning: stages.filter(s => s.status === 'warning').length,
        error: stages.filter(s => s.status === 'error').length,
        skipped: stages.filter(s => s.status === 'skipped').length,
      };

      res.json({ guildId, serverName: guild.name, stages, summary, timestamp: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/setup/preview', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      if (!guild) return res.status(400).json({ error: 'Bot no conectado a este servidor' });

      const config = await ServerConfig.findOne({ guildId });
      const mappings = config?.roleMappings || new Map();
      const preview = [];

      const missingRoles = ROLE_DEFINITIONS.filter(def => {
        const mapping = mappings.get(def.key);
        const role = (mapping?.roleId ? guild.roles.cache.get(mapping.roleId) : null) || guild.roles.cache.find(ro => ro.name === def.defaultName);
        return !role;
      });
      preview.push({ stage: 'Roles', action: missingRoles.length > 0 ? `Crear ${missingRoles.length} rol(es) faltantes` : 'Todos los roles existen', pending: missingRoles.length > 0 });

      const missingChannels = CHANNEL_DEFINITIONS.filter(def => {
        const chId = config?.channels?.[def.key];
        return !chId || !guild.channels.cache.has(chId);
      });
      preview.push({ stage: 'Canales', action: missingChannels.length > 0 ? `Crear ${missingChannels.length} canal(es) faltantes` : 'Todos los canales configurados', pending: missingChannels.length > 0 });

      const local = loadLocalCommands().filter(c => !c.error);
      const registered = await getRegisteredCommands(client, guildId);
      const allReg = [...registered.guild, ...registered.global];
      const missingCmds = local.filter(c => !allReg.find(re => re.name === c.name));
      preview.push({ stage: 'Comandos slash', action: missingCmds.length > 0 ? `Registrar ${missingCmds.length} comando(s)` : `${local.length} comandos OK`, pending: missingCmds.length > 0 });

      const memberCount = guild.memberCount;
      const dbCount = await Level.countDocuments({ guildId });
      preview.push({ stage: 'Base de datos', action: `${dbCount} registros existentes de ~${memberCount} miembros`, pending: dbCount < memberCount });

      const hasRulesChannel = !!config?.channels?.rules;
      preview.push({ stage: 'Canal de reglas', action: hasRulesChannel ? 'Canal configurado' : 'Sin canal configurado', pending: !hasRulesChannel });

      const ytOk = config?.features?.youtube && config?.integrations?.youtubeChannelId;
      preview.push({ stage: 'YouTube', action: ytOk ? 'Integrado' : 'No configurado', pending: !ytOk });

      const kickOk = config?.features?.kick && config?.integrations?.kickUsername;
      preview.push({ stage: 'Kick', action: kickOk ? 'Integrado' : 'No configurado', pending: !kickOk });

      res.json({ guildId, serverName: guild.name, preview });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/setup/rules', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const config = await ServerConfig.findOne({ guildId: r.guildId });
      const defaultImage = require('../utils/images/imagesURL.js')['card-reglas'];
      res.json({
        text: config?.rulesText || process.env.REGLAS || '',
        imageUrl: config?.rulesImageUrl || defaultImage || '',
        defaultText: process.env.REGLAS || '',
        defaultImageUrl: defaultImage || '',
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/setup/rules', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { text, imageUrl } = req.body;
      const update = {};
      if (text !== undefined) update.rulesText = text.trim() || null;
      if (imageUrl !== undefined) update.rulesImageUrl = imageUrl.trim() || null;
      if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Nada que actualizar' });
      const config = await ServerConfig.findOneAndUpdate({ guildId: r.guildId }, { $set: update }, { new: true, upsert: true });

      let messageUpdated = false;
      const rulesChId = config.channels?.rules;
      if (rulesChId && r.guild) {
        const rulesChannel = r.guild.channels.cache.get(rulesChId);
        if (rulesChannel) {
          let existingMsg = null;
          if (config.rulesMessageId) {
            existingMsg = await rulesChannel.messages.fetch(config.rulesMessageId).catch(() => null);
          }
          if (!existingMsg) {
            const msgs = await rulesChannel.messages.fetch({ limit: 20 });
            existingMsg = msgs.find(m => m.author.id === client.user.id && m.embeds.length > 0 && m.embeds[0].title?.includes('REGLAS'));
            if (existingMsg) await ServerConfig.findOneAndUpdate({ guildId: r.guildId }, { $set: { rulesMessageId: existingMsg.id } });
          }
          if (existingMsg) {
            const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
            const finalText = config.rulesText || process.env.REGLAS || 'Reglas del servidor - Por configurar';
            const defaultImg = require('../utils/images/imagesURL.js')['card-reglas'];
            const imgUrl = config.rulesImageUrl || defaultImg;
            const attachment = new AttachmentBuilder(imgUrl, { name: 'imagen_reglas.jpg' });
            const embed = new EmbedBuilder().setImage('attachment://imagen_reglas.jpg').setTitle('📕 | REGLAS GENERALES').setColor(0x9d2c2d).setDescription(finalText);
            await existingMsg.edit({ embeds: [embed], files: [attachment] });
            messageUpdated = true;
          }
        }
      }

      res.json({ ok: true, messageUpdated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  CONFIG
  // ══════════════════════════════════════

  router.get('/config', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const config = await ServerConfig.findOne({ guildId });

      const resolve = (id) => {
        if (!id || !guild) return { id: id || null, name: null };
        const ch = guild.channels.cache.get(id);
        return { id, name: ch?.name || null };
      };

      const resolveRole = (id) => {
        if (!id || !guild) return { id: id || null, name: null };
        const role = guild.roles.cache.get(id);
        return { id, name: role?.name || null };
      };

      res.json({
        guild: { id: guildId, name: guild?.name || config?.name || null },
        channels: {
          rules: resolve(config?.channels?.rules),
          welcome: resolve(config?.channels?.welcome),
          notifications: resolve(config?.channels?.notifications),
          streams: resolve(config?.channels?.streams),
          stats: resolve(config?.channels?.stats),
          logs: resolve(config?.channels?.logs),
          commands: resolve(config?.channels?.commands),
        },
        roles: {
          notifications: resolveRole(config?.roles?.notifications),
        },
        integrations: config?.integrations || {},
        features: config?.features || {},
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  ACTIVITY STATS
  // ══════════════════════════════════════

  router.get('/activity/today', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const date = new Date().toISOString().slice(0, 10);
      const stat = await ActivityStat.findOne({ guildId: r.guildId, date });
      res.json(stat || { messages: 0, activeUsers: [], newMembers: 0, leftMembers: 0, channelStats: {}, hourlyActivity: Array(24).fill(0), voiceMinutes: 0 });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/activity/range', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { from, to, days } = req.query;
      let dateFrom, dateTo;
      if (days) {
        dateTo = new Date().toISOString().slice(0, 10);
        const d = new Date(); d.setDate(d.getDate() - Number(days) + 1);
        dateFrom = d.toISOString().slice(0, 10);
      } else {
        dateFrom = from;
        dateTo = to || new Date().toISOString().slice(0, 10);
      }
      const stats = await ActivityStat.find({ guildId: r.guildId, date: { $gte: dateFrom, $lte: dateTo } }).sort({ date: 1 });
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/activity/top-users', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const days = Number(req.query.days) || 7;
      const d = new Date(); d.setDate(d.getDate() - days + 1);
      const dateFrom = d.toISOString().slice(0, 10);

      const stats = await ActivityStat.find({ guildId: r.guildId, date: { $gte: dateFrom } });
      const userCount = {};
      for (const stat of stats) {
        for (const uid of stat.activeUsers) userCount[uid] = (userCount[uid] || 0) + 1;
      }

      const sorted = Object.entries(userCount).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([userId, daysActive]) => ({ userId, daysActive }));
      const guild = client.guilds.cache.get(r.guildId);
      for (const entry of sorted) {
        try {
          const member = await guild?.members.fetch(entry.userId);
          entry.username = member?.displayName || member?.user?.username || 'Desconocido';
        } catch { entry.username = 'Desconocido'; }
      }
      res.json(sorted);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/activity/top-channels', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const days = Number(req.query.days) || 7;
      const d = new Date(); d.setDate(d.getDate() - days + 1);
      const dateFrom = d.toISOString().slice(0, 10);

      const stats = await ActivityStat.find({ guildId: r.guildId, date: { $gte: dateFrom } });
      const channelCount = {};
      for (const stat of stats) {
        if (stat.channelStats) {
          for (const [chId, data] of stat.channelStats) {
            if (!channelCount[chId]) channelCount[chId] = { name: data.name, count: 0 };
            channelCount[chId].count += data.count;
          }
        }
      }

      const sorted = Object.entries(channelCount).sort((a, b) => b[1].count - a[1].count).slice(0, 20).map(([channelId, data]) => ({ channelId, name: data.name, messages: data.count }));
      res.json(sorted);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  SCHEDULED STREAMS
  // ══════════════════════════════════════

  router.get('/streams', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const streams = await ScheduledStream.find({ guildId: r.guildId }).sort({ streamDate: -1 }).limit(50);
      res.json(streams);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/streams', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { title, streamDate, notifyMinutesBefore, channelId, message, roleId, streamUrl, imageUrl } = req.body;
      if (!title?.trim()) return res.status(400).json({ error: 'Titulo requerido' });
      if (!streamDate) return res.status(400).json({ error: 'Fecha requerida' });
      if (!channelId) return res.status(400).json({ error: 'Canal requerido' });
      const parsedDate = new Date(streamDate);
      if (isNaN(parsedDate.getTime())) return res.status(400).json({ error: 'Fecha invalida' });

      if (r.guild && !r.guild.channels.cache.has(channelId)) {
        return res.status(400).json({ error: 'Canal no pertenece a este servidor' });
      }

      const stream = new ScheduledStream({
        guildId: r.guildId,
        title: title.trim(),
        streamDate: parsedDate,
        notifyMinutesBefore: notifyMinutesBefore?.length ? notifyMinutesBefore.map(Number) : [30],
        channelId,
        message: message?.trim() || '',
        roleId: roleId || null,
        streamUrl: streamUrl?.trim() || '',
        imageUrl: imageUrl?.trim() || '',
      });
      await stream.save();
      res.json(stream);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/streams/:id', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { title, streamDate, notifyMinutesBefore, channelId, message, roleId, streamUrl, imageUrl, status } = req.body;
      const update = {};
      if (title !== undefined) update.title = title.trim();
      if (streamDate !== undefined) {
        const d = new Date(streamDate);
        if (isNaN(d.getTime())) return res.status(400).json({ error: 'Fecha invalida' });
        update.streamDate = d;
      }
      if (notifyMinutesBefore !== undefined) update.notifyMinutesBefore = notifyMinutesBefore.map(Number);
      if (channelId !== undefined) update.channelId = channelId;
      if (message !== undefined) update.message = message.trim();
      if (roleId !== undefined) update.roleId = roleId || null;
      if (streamUrl !== undefined) update.streamUrl = streamUrl.trim();
      if (imageUrl !== undefined) update.imageUrl = imageUrl.trim();
      if (status !== undefined && ['scheduled', 'live', 'cancelled'].includes(status)) update.status = status;

      const stream = await ScheduledStream.findOneAndUpdate({ _id: req.params.id, guildId: r.guildId }, { $set: update }, { new: true });
      if (!stream) return res.status(404).json({ error: 'Stream no encontrado' });
      res.json(stream);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/streams/:id', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const result = await ScheduledStream.deleteOne({ _id: req.params.id, guildId: r.guildId });
      res.json({ ok: true, deleted: result.deletedCount });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/streams/:id/live', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const stream = await ScheduledStream.findOneAndUpdate({ _id: req.params.id, guildId: r.guildId }, { $set: { status: 'live' } }, { new: true });
      if (!stream) return res.status(404).json({ error: 'Stream no encontrado' });
      res.json(stream);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  IMAGE MANAGER
  // ══════════════════════════════════════

  router.get('/images', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      let doc = await ImageConfig.findOne({ guildId: r.guildId });
      if (!doc) {
        const images = {};
        for (const [key, def] of Object.entries(DEFAULT_IMAGES)) {
          images[key] = { url: def.url, category: def.category, label: def.label, defaultUrl: def.url };
        }
        doc = new ImageConfig({ guildId: r.guildId, images });
        await doc.save();
      }

      const result = {};
      for (const [key, def] of Object.entries(DEFAULT_IMAGES)) {
        const saved = doc.images?.get(key);
        result[key] = {
          key,
          url: saved?.url || def.url,
          category: def.category,
          label: def.label,
          defaultUrl: def.url,
          isCustom: saved ? saved.url !== def.url : false,
        };
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/images/:key', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { key } = req.params;
      const { url } = req.body;
      if (!DEFAULT_IMAGES[key]) return res.status(404).json({ error: 'Imagen no encontrada' });
      if (!url?.trim()) return res.status(400).json({ error: 'URL requerida' });

      const def = DEFAULT_IMAGES[key];
      await ImageConfig.findOneAndUpdate(
        { guildId: r.guildId },
        { $set: { [`images.${key}`]: { url: url.trim(), category: def.category, label: def.label, defaultUrl: def.url } } },
        { upsert: true }
      );
      invalidateCache(r.guildId);
      res.json({ ok: true, key, url: url.trim() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/images/:key/reset', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { key } = req.params;
      if (!DEFAULT_IMAGES[key]) return res.status(404).json({ error: 'Imagen no encontrada' });
      const def = DEFAULT_IMAGES[key];
      await ImageConfig.findOneAndUpdate(
        { guildId: r.guildId },
        { $set: { [`images.${key}`]: { url: def.url, category: def.category, label: def.label, defaultUrl: def.url } } },
        { upsert: true }
      );
      invalidateCache(r.guildId);
      res.json({ ok: true, key, url: def.url });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/images/reset-all', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const images = {};
      for (const [key, def] of Object.entries(DEFAULT_IMAGES)) {
        images[key] = { url: def.url, category: def.category, label: def.label, defaultUrl: def.url };
      }
      await ImageConfig.findOneAndUpdate({ guildId: r.guildId }, { $set: { images } }, { upsert: true });
      invalidateCache(r.guildId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ══════════════════════════════════════
  //  DIAGNOSTICS
  // ══════════════════════════════════════

  router.get('/diagnostics', async (req, res) => {
    try {
      const r = resolveGuild(req, res); if (!r) return;
      const { guildId, guild } = r;
      const config = await ServerConfig.findOne({ guildId });
      const checks = [];

      // Discord connection
      checks.push({
        module: 'Discord',
        name: 'Conexion a Discord',
        status: client.isReady() ? 'ok' : 'error',
        detail: client.isReady() ? `Conectado como ${client.user.tag}` : 'Bot desconectado',
        fix: client.isReady() ? null : 'Reiniciar el bot',
      });

      // MongoDB
      const mongoState = ['desconectado', 'conectado', 'conectando', 'desconectando'][require('mongoose').connection.readyState] || 'desconocido';
      checks.push({
        module: 'Base de datos',
        name: 'MongoDB',
        status: mongoState === 'conectado' ? 'ok' : 'error',
        detail: `Estado: ${mongoState}`,
        fix: mongoState !== 'conectado' ? 'Verificar MONGODB_URI en .env' : null,
      });

      // Guild access
      checks.push({
        module: 'Discord',
        name: 'Acceso al servidor',
        status: guild ? 'ok' : 'error',
        detail: guild ? `${guild.name} (${guild.memberCount} miembros)` : 'Bot no esta en este servidor',
        fix: guild ? null : 'Agregar el bot al servidor con el enlace de invitacion',
      });

      // Channels
      const channelKeys = ['rules', 'welcome', 'notifications', 'streams', 'stats', 'logs', 'commands'];
      for (const key of channelKeys) {
        const chId = config?.channels?.[key];
        if (!chId) {
          checks.push({ module: 'Canales', name: `Canal: ${key}`, status: 'unconfigured', detail: 'Sin configurar', fix: `Configurar canal ${key} en Configuracion` });
        } else if (guild && !guild.channels.cache.has(chId)) {
          checks.push({ module: 'Canales', name: `Canal: ${key}`, status: 'error', detail: `Canal ${chId} no encontrado en este servidor`, fix: `El canal fue eliminado o pertenece a otro servidor. Reconfigurarlo en Configuracion` });
        } else {
          const ch = guild?.channels.cache.get(chId);
          checks.push({ module: 'Canales', name: `Canal: ${key}`, status: 'ok', detail: ch ? `#${ch.name}` : chId });
        }
      }

      // Roles
      const roleNames = require('../utils/roles/rolesPorNivel');
      const { ROLE_MI_GENTE } = require('../utils/constants');
      const allRoleNames = [ROLE_MI_GENTE, ...roleNames.map(r => r.nombre)];
      for (const roleName of allRoleNames) {
        const role = guild?.roles.cache.find(r => r.name === roleName);
        if (!guild) {
          checks.push({ module: 'Roles', name: `Rol: ${roleName}`, status: 'warning', detail: 'Bot no conectado al servidor', fix: null });
        } else if (!role) {
          checks.push({ module: 'Roles', name: `Rol: ${roleName}`, status: 'error', detail: 'No encontrado en el servidor', fix: `Crear el rol "${roleName}" en la configuracion de Discord` });
        } else {
          const botMember = guild.members.me;
          const canManage = botMember && botMember.roles.highest.position > role.position;
          checks.push({ module: 'Roles', name: `Rol: ${roleName}`, status: canManage ? 'ok' : 'warning', detail: canManage ? `Encontrado (${role.members.size} miembros)` : `Encontrado pero el bot no tiene permisos para asignarlo (posicion del rol es muy alta)`, fix: canManage ? null : 'Mover el rol del bot por encima de este rol en la jerarquia de Discord' });
        }
      }

      // YouTube
      const ytId = config?.integrations?.youtubeChannelId;
      const ytEnabled = config?.features?.youtube;
      if (!ytEnabled) {
        checks.push({ module: 'YouTube', name: 'YouTube', status: 'unconfigured', detail: 'Deshabilitado', fix: 'Habilitar YouTube en Configuracion > Funcionalidades' });
      } else if (!ytId) {
        checks.push({ module: 'YouTube', name: 'YouTube', status: 'warning', detail: 'Habilitado pero sin Channel ID', fix: 'Configurar YouTube Channel ID en Configuracion > Integraciones' });
      } else {
        try {
          const checkNewVideo = require('../utils/notifications/youTubeNotification');
          const ytResults = await checkNewVideo(client, config);
          const ytResult = ytResults?.[0];
          checks.push({ module: 'YouTube', name: 'YouTube', status: ytResult?.status === 'error' ? 'error' : 'ok', detail: ytResult?.error || `Channel ID: ${ytId}`, fix: ytResult?.status === 'error' ? 'Verificar que el Channel ID es correcto' : null });
        } catch (e) {
          checks.push({ module: 'YouTube', name: 'YouTube', status: 'error', detail: e.message, fix: 'Verificar YouTube Channel ID y conexion a internet' });
        }
      }

      // Kick
      const kickUser = config?.integrations?.kickUsername;
      const kickEnabled = config?.features?.kick;
      if (!kickEnabled) {
        checks.push({ module: 'Kick', name: 'Kick', status: 'unconfigured', detail: 'Deshabilitado', fix: 'Habilitar Kick en Configuracion > Funcionalidades' });
      } else if (!kickUser) {
        checks.push({ module: 'Kick', name: 'Kick', status: 'warning', detail: 'Habilitado pero sin username', fix: 'Configurar Kick Username en Configuracion > Integraciones' });
      } else {
        try {
          const checkKick = require('../utils/notifications/kickNotification');
          const kickResults = await checkKick(client, config);
          const kickResult = kickResults?.[0];
          checks.push({ module: 'Kick', name: 'Kick', status: kickResult?.status === 'error' ? 'error' : 'ok', detail: kickResult?.error || `Usuario: ${kickUser}`, fix: kickResult?.status === 'error' ? 'Verificar que el username de Kick es correcto' : null });
        } catch (e) {
          checks.push({ module: 'Kick', name: 'Kick', status: 'error', detail: e.message, fix: 'Verificar Kick username y conexion a internet' });
        }
      }

      // Notification channel
      const notifChId = config?.channels?.notifications;
      if (!notifChId) {
        checks.push({ module: 'Notificaciones', name: 'Canal de notificaciones', status: 'unconfigured', detail: 'Sin configurar', fix: 'Configurar canal de notificaciones en Configuracion' });
      }

      // Features summary
      const features = config?.features || {};
      checks.push({
        module: 'General',
        name: 'Funcionalidades activas',
        status: 'ok',
        detail: Object.entries(features).filter(([, v]) => v).map(([k]) => k).join(', ') || 'Ninguna',
      });

      res.json({
        guildId,
        serverName: guild?.name || config?.name || 'Desconocido',
        botUptime: client.uptime,
        botPing: client.ws.ping,
        timestamp: new Date().toISOString(),
        checks,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/images/:key/validate', async (req, res) => {
    try {
      const { url } = req.body;
      if (!url?.trim()) return res.status(400).json({ error: 'URL requerida' });
      const { default: fetch } = await import('node-fetch').catch(() => ({ default: globalThis.fetch }));
      const response = await fetch(url.trim(), { method: 'HEAD', signal: AbortSignal.timeout(8000) });
      const contentType = response.headers.get('content-type') || '';
      const isImage = contentType.startsWith('image/');
      res.json({ valid: response.ok && isImage, status: response.status, contentType, isImage });
    } catch (err) {
      res.json({ valid: false, error: err.message });
    }
  });

  return router;
};
