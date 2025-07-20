const { createCanvas, loadImage, registerFont } = require("canvas");
const path = require("path");
const images = require('../../utils/images/imagesURL.js');
const cardRankUrl = images['card-rank'];
const roles = require('../../utils/roles/rolesPorNivel.js')

registerFont(path.resolve(__dirname, "../../fonts/RoseKnight.ttf"), {
  family: 'RoseKnight',
});
registerFont(path.resolve(__dirname, "../../fonts/MorrisRoman-Black.ttf"), {
  family: 'MorrisRoman',
});

async function generateRankCard(top) {
  const width = 540;
  const height = 1080;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Fondo
  const fondo = await loadImage(cardRankUrl);
  ctx.drawImage(fondo, 0, 0, width, height);

  // --- TÍTULO "Top 10" ---
  ctx.fillStyle =' #ffcc4d'; 
  ctx.font = "bold 64px RoseKnight";
  ctx.textAlign = "center";
  ctx.fillText("Top 10", width / 2, 80);

  // Configuración
  const avatarSize = 64;
  const startY = 140; // más abajo por el título

  for (let index = 0; index < Math.min(top.length, 10); index++) {
    const user = top[index];
    const rol = roles.find(r => user.level >= r.nivelMin && user.level <= r.nivelMax);
    // Cargar avatar (debe ser await)
    let avatar;
    try {
      avatar = await loadImage(user.avatarURL);
    } catch {
      avatar = await loadImage(path.join(__dirname, 'default-avatar.png'));
    }

    const avatarX = 60;
    const avatarY = startY + index * 90;

    // Dibujo circular del avatar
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
    ctx.fillStyle = '#ffffffd5'
    ctx.font = "bold 28px 'MorrisRoman'";
    ctx.textAlign = "left"
    ctx.fillText(
      `${index + 1} - ${user.username}`,
      146,
      avatarY + 25
    );
    ctx.font = "24px 'MorrisRoman'";
   ctx.textAlign = "left"
    ctx.fillText(
      `Nivel ${user.level} - XP: ${user.xp} - ${rol.nombre}`,
      146,
      avatarY + 55
    );
  }

  return canvas.toBuffer("image/png");
}

module.exports = generateRankCard;

module.exports = generateRankCard;
