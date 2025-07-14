const { createCanvas, loadImage } = require("canvas");
const path = require("path");

async function generateLevelCard(usuario) {
  const width = 930;
  const height = 280;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Fondo
  const fondo = await loadImage(path.join(__dirname, "card-1.png"));
  ctx.drawImage(fondo, 0, 0, width, height);

  // Avatar
  const avatarSize = 130;
  const avatarX = 30;
  const avatarY = 30;
  const avatar = await loadImage(usuario.avatarURL);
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

  // Nombre del usuario (a la derecha del avatar)
  ctx.fillStyle = "#fff";
  ctx.font = "bold 40px Sans";
  ctx.fillText(usuario.nombre, avatarX + avatarSize + 20, avatarY + 70);

  // Rango (arriba derecha)
  ctx.fillStyle = "#ccc";
  ctx.font = "bold 35px Sans";
  ctx.textAlign = "right";
  ctx.fillText(`#${usuario.rank}`, width - 60, 70);

  // Nivel (debajo del rango)
  ctx.fillStyle = "#fff";
  ctx.font = "bold 32px Sans";
  ctx.fillText(`NIVEL ${usuario.nivel}`, width - 60, 200);

  ctx.textAlign = "start"; // Restaurar alineación por defecto

  // XP barra
  const barraX = 30;
  const barraY = 210;
  const barraW = width - 2 * barraX;
  const barraH = 30;
  const xpPercent = Math.min(usuario.xp / usuario.xpTotal, 1);

  // Fondo de barra
  ctx.fillStyle = "#222";
  ctx.fillRect(barraX, barraY, barraW, barraH);

  // Degradado
  const grad = ctx.createLinearGradient(barraX, barraY, barraX + barraW, barraY);
  grad.addColorStop(0, "#00ffcc");
  grad.addColorStop(0.5, "#4facfe");
  grad.addColorStop(1, "#00f2fe");

  ctx.fillStyle = grad;
  ctx.fillRect(barraX, barraY, barraW * xpPercent, barraH);

  // XP texto
  ctx.fillStyle = "#fff";
  ctx.font = "20px Sans";
  ctx.fillText(`${usuario.xp} / ${usuario.xpTotal} XP`, barraX + barraW - 180, barraY + 22);

  return canvas.toBuffer("image/png");
}

module.exports = generateLevelCard;
