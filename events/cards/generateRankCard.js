const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const path = require("path");
const images = require('../../utils/images/imagesURL.js');
const cardRankUrl = images['card-rank'];
const roles = require('../../utils/roles/rolesPorNivel.js');

GlobalFonts.registerFromPath(path.resolve(__dirname, "../../fonts/RoseKnight.ttf"), 'RoseKnight');
GlobalFonts.registerFromPath(path.resolve(__dirname, "../../fonts/MorrisRoman-Black.ttf"), 'MorrisRoman');

async function generateRankCard(top) {
  const width = 540;
  const height = 1080;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  try {
    // Fondo principal
    const fondo = await loadImage(cardRankUrl);
    ctx.drawImage(fondo, 0, 0, width, height);
  } catch (err) {
    console.error("❌ Error cargando fondo de rank card:", err);
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, width, height);
  }

  // --- TÍTULO "Top 10" ---
  ctx.fillStyle = '#ffcc4d';
  ctx.font = "bold 64px RoseKnight";
  ctx.textAlign = "center";
  ctx.fillText("Top 10", width / 2, 80);

  // Configuración
  const avatarSize = 64;
  const startY = 140;

  for (let index = 0; index < Math.min(top.length, 10); index++) {
    const user = top[index];

    try {
      const avatarURL = user.avatarURL;
      const username = user.username ?? "Usuario";
      const level = user.level ?? 0;
      const xp = user.xp ?? 0;

      const rol = roles.find(r => level >= r.nivelMin && level <= r.nivelMax) || { nombre: "Sin rol" };

      let avatar;
      try {
        avatar = await loadImage(avatarURL);
      } catch {
        const defCanvas = createCanvas(avatarSize, avatarSize);
        const defCtx = defCanvas.getContext("2d");
        defCtx.fillStyle = "#333";
        defCtx.fillRect(0, 0, avatarSize, avatarSize);
        defCtx.fillStyle = "#888";
        defCtx.font = "bold 24px sans-serif";
        defCtx.textAlign = "center";
        defCtx.fillText("?", avatarSize / 2, avatarSize / 2 + 8);
        avatar = defCanvas;
      }

      const avatarX = 60;
      const avatarY = startY + index * 90;

      // Avatar circular
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        avatarX + avatarSize / 2,
        avatarY + avatarSize / 2,
        avatarSize / 2,
        0,
        Math.PI * 2
      );
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();

      // Texto
      ctx.fillStyle = '#ffffffd5';
      ctx.font = "bold 28px 'MorrisRoman'";
      ctx.textAlign = "left";
      ctx.fillText(`${index + 1} - ${username}`, 146, avatarY + 25);

      ctx.font = "24px 'MorrisRoman'";
      ctx.fillText(`Nivel ${level} - XP: ${xp} - ${rol.nombre}`, 146, avatarY + 55);

    } catch (err) {
      console.error(`⚠️ Error al generar entrada #${index + 1} del ranking:`, err);
    }
  }

  return canvas.toBuffer("image/png");
}

module.exports = generateRankCard;
