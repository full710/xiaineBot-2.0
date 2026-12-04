const { createCanvas, loadImage, registerFont } = require("canvas");
const path = require("path");
const axios = require("axios");
const fs = require("fs");

const fontPath = path.resolve(__dirname, "../../fonts/MorrisRoman-Black.ttf");
registerFont(fontPath, { family: 'MorrisRoman' });

async function generateLevelCard(usuario) {
  const width = 480;
  const height = 670;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  try {
    // Validar datos de entrada
    if (!usuario || typeof usuario !== "object") {
      throw new Error("Parámetro 'usuario' inválido o no definido");
    }

    // Cargar imagen de fondo del rol
    let fondo;
    try {
      if (usuario.imagenRol && usuario.imagenRol.startsWith("http")) {
        const response = await axios.get(usuario.imagenRol, {
          responseType: "arraybuffer",
        });
        fondo = await loadImage(response.data);
      } else {
        throw new Error("URL no válida, usando imagen local por defecto");
      }
    } catch (e) {
      console.warn("⚠️ No se pudo cargar la imagen del rol. Usando fondo por defecto.");
      const fallback = createCanvas(width, height);
      const fCtx = fallback.getContext("2d");
      fCtx.fillStyle = "#1a1a2e";
      fCtx.fillRect(0, 0, width, height);
      fondo = fallback;
    }

    ctx.drawImage(fondo, 0, 0, width, height);

    // Nombre del usuario
    ctx.font = '26px MorrisRoman';
    ctx.fillStyle = usuario.colorRol || "#ffffff";
    ctx.fillText(usuario.nombre || "Desconocido", 140, 571);

    // Nombre del rol
    ctx.font = '25px MorrisRoman';
    ctx.fillText(`${usuario.rank || "?"}`, 130, 595);

    // XP actual
    ctx.font = '22px MorrisRoman';
    const xpTexto = `${usuario.xp ?? 0} / ${usuario.xpTotal ?? 100} XP`;
    ctx.fillText(xpTexto, 101, 616);

    return canvas.toBuffer("image/png");
  } catch (err) {
    console.error("❌ Error generando la tarjeta de nivel:", err);
    
    // Opción alternativa: devolver imagen de error o buffer vacío
    const fallbackCanvas = createCanvas(width, height);
    const fallbackCtx = fallbackCanvas.getContext("2d");
    fallbackCtx.fillStyle = "#000";
    fallbackCtx.fillRect(0, 0, width, height);
    fallbackCtx.fillStyle = "#fff";
    fallbackCtx.font = "20px sans-serif";
    fallbackCtx.fillText("Error generando tarjeta", 100, 330);

    return fallbackCanvas.toBuffer("image/png");
  }
}

module.exports = generateLevelCard;
