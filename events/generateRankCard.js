const { createCanvas, loadImage } = require("canvas");
const path = require("path");

async function generateRankCard(top) {
  const width = 1536;
  const height = 1024;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Fondo
  const fondo = await loadImage(path.join(__dirname, "card-1.png"));
  ctx.drawImage(fondo, 0, 0, width, height);

  // Configuración
  const avatarSize = 64;
  const startY = 100;

  for (let index = 0; index < top.length; index++) {
    const user = top[index];

    // Cargar avatar (debe ser await)
    let avatar;
    try {
      avatar = await loadImage(user.avatarURL);
    } catch {
      avatar = await loadImage(path.join(__dirname, 'default-avatar.png')); // fallback
    }

    const avatarX = 100;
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
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px Sans";
    ctx.fillText(
      `#${index + 1} - ${user.username}`,
      avatarX + avatarSize + 20,
      avatarY + 30
    );
    ctx.font = "28px Sans";
    ctx.fillText(
      `Nivel ${user.level} - XP: ${user.xp}`,
      avatarX + avatarSize + 20,
      avatarY + 65
    );
  }

  return canvas.toBuffer("image/png");
}

module.exports = generateRankCard;
