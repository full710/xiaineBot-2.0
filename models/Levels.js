const mongoose = require("mongoose");

const levelSchema = new mongoose.Schema({
  userId: String,
  guildId: String,
  username: {
    type: String,
    default: "Usuario desconocido",
  },
  xp: {
    type: Number,
    default: 0,
  },
  level: {
    type: Number,
    default: 1,
  },
});

module.exports = mongoose.model("Level", levelSchema);
