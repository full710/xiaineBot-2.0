const ImageConfig = require('../../models/ImageConfig');

const DEFAULT_IMAGES = {
  'card-rank': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752953793/card-1_brddmu.png',
    category: 'Rankings',
    label: 'Fondo tarjeta ranking',
  },
  'card-bienvenida': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752953794/imagen_bienvenida_r2ldvt.png',
    category: 'Bienvenida',
    label: 'Imagen de bienvenida',
  },
  'card-reglas': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752953792/imagen_reglas_jrf4pj.jpg',
    category: 'Reglas',
    label: 'Imagen de reglas',
  },
  'role-fosil': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752887410/1_nzo5fm.png',
    category: 'Roles',
    label: 'Tarjeta rol Fosil',
  },
  'role-centinela': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752887410/2_qphatz.png',
    category: 'Roles',
    label: 'Tarjeta rol Centinela',
  },
  'role-arcanista': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752885665/3_g79rlv.png',
    category: 'Roles',
    label: 'Tarjeta rol Arcanista',
  },
  'role-vinculo': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752885664/4_kjcycs.png',
    category: 'Roles',
    label: 'Tarjeta rol Vinculo',
  },
  'role-nexus': {
    url: 'https://res.cloudinary.com/ds8limh0y/image/upload/v1752887410/5_yumonk.png',
    category: 'Roles',
    label: 'Tarjeta rol Nexus',
  },
  'stream-online-banner': {
    url: 'https://i.imgur.com/Q4Z1H0I.png',
    category: 'Streams',
    label: 'Banner stream online',
  },
  'stream-offline-banner': {
    url: 'https://i.imgur.com/Q4Z1H0I.png',
    category: 'Streams',
    label: 'Banner stream offline',
  },
};

const guildCache = new Map();

async function loadImages(guildId) {
  if (guildCache.has(guildId)) return guildCache.get(guildId);

  let doc = await ImageConfig.findOne({ guildId });
  if (!doc) {
    const images = {};
    for (const [key, def] of Object.entries(DEFAULT_IMAGES)) {
      images[key] = { ...def, defaultUrl: def.url };
    }
    doc = new ImageConfig({ guildId, images });
    await doc.save();
  }

  const result = {};
  for (const [key, def] of Object.entries(DEFAULT_IMAGES)) {
    const saved = doc.images?.get(key);
    result[key] = saved?.url || def.url;
  }

  guildCache.set(guildId, result);
  return result;
}

function invalidateCache(guildId) {
  if (guildId) {
    guildCache.delete(guildId);
  } else {
    guildCache.clear();
  }
}

async function getImageUrl(guildId, key) {
  const images = await loadImages(guildId);
  return images[key] || DEFAULT_IMAGES[key]?.url || null;
}

module.exports = { DEFAULT_IMAGES, loadImages, invalidateCache, getImageUrl };
