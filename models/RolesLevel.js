const mongoose = require("mongoose");

const rolesLevelSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  roles: [
    {
      level: { type: Number, required: true },
      roleId: { type: String, required: true },
      imageUrl: { type: String, required: true },
    },
  ],
});

module.exports = mongoose.model("RolesLevel", rolesLevelSchema);
