const { createCanvas, loadImage, registerFont } = require("canvas");
const path = require("path");
const axios = require("axios");
const fs = require("fs");
registerFont(path.resolve(__dirname, "../../fonts/MorrisRoman-Black.ttf"), {
  family: 'MorrisRoman',
});
const roles = require('../../utils/roles/rolesPorNivel.js')

async function generateLevelCard(usuario) {
  console.log(
    fs.existsSync(path.resolve(__dirname, "../../fonts/MorrisRoman-Black.ttf"))
  );
  const width = 480;
  const height = 670;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  let fondo;
  try {
    const response = await axios.get(usuario.imagenRol, {
      responseType: "arraybuffer",
    });
    fondo = await loadImage(response.data);
  } catch {
    fondo = await loadImage(path.join(__dirname, "../../images/card-1.png"));
  }
  ctx.drawImage(fondo, 0, 0, width, height);
  // Nombre del usuario
  ctx.font = '26px MorrisRoman'
  ctx.fillStyle = usuario.colorRol;
  ctx.fillText(usuario.nombre, 140, 571);

  // Nombre del rol
  ctx.font = '25x MorrisRoman'
  ctx.fillText(`${usuario.rank}`, 130, 595);

  // Nivel y XP
  ctx.font = '22px MorrisRoman'
  ctx.fillText(`${usuario.xp} / ${usuario.xpTotal} XP`, 101, 616);

  // // Avatar redondo
  // const avatarSize = 130;
  // const avatarX = 30;
  // const avatarY = 30;
  // const avatar = await loadImage(usuario.avatarURL);
  // ctx.save();
  // ctx.beginPath();
  // ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
  // ctx.closePath();
  // ctx.clip();
  // ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
  // ctx.restore();

  // // Nombre del usuario
  // ctx.fillStyle = "#fff";
  // ctx.font = "bold 40px Sans";
  // ctx.fillText(usuario.nombre, avatarX + avatarSize + 20, avatarY + 70);

  // // Rango (posición en el top)
  // ctx.fillStyle = "#ccc";
  // ctx.font = "bold 35px Sans";
  // ctx.textAlign = "right";
  // ctx.fillText(`#${usuario.rank}`, width - 60, 70);

  // // Nivel actual
  // ctx.fillStyle = "#fff";
  // ctx.font = "bold 32px Sans";
  // ctx.fillText(`NIVEL ${usuario.nivel}`, width - 60, 200);

  // // Rango/nombre del rol actual
  // if (usuario.nombreRol) {
  //   ctx.fillStyle = "#ffffffaa";
  //   ctx.font = "italic 26px Sans";
  //   ctx.textAlign = "start";
  //   ctx.fillText(usuario.nombreRol, avatarX + avatarSize + 20, avatarY + 105);
  // }

  // ctx.textAlign = "start"; // Restaurar alineación

  // // XP barra
  // const barraX = 30;
  // const barraY = 210;
  // const barraW = width - 2 * barraX;
  // const barraH = 30;
  // const xpPercent = Math.min(usuario.xp / usuario.xpTotal, 1);

  // // Fondo barra
  // ctx.fillStyle = "#222";
  // ctx.fillRect(barraX, barraY, barraW, barraH);

  // // Degradado con color del rol
  // const grad = ctx.createLinearGradient(barraX, barraY, barraX + barraW, barraY);
  // grad.addColorStop(0, usuario.colorRol || "#00ffcc");
  // grad.addColorStop(1, "#00f2fe");

  // ctx.fillStyle = grad;
  // ctx.fillRect(barraX, barraY, barraW * xpPercent, barraH);

  // // XP texto
  // ctx.fillStyle = "#fff";
  // ctx.font = "20px Sans";
  // ctx.fillText(`${usuario.xp} / ${usuario.xpTotal} XP`, barraX + barraW - 180, barraY + 22);

  return canvas.toBuffer("image/png");
}

module.exports = generateLevelCard;
