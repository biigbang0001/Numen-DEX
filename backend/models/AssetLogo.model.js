const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  _id: { type: String },
  version: { type: Number, required: true },
  imageHash: { type: String, required: true },
  png: { type: Buffer, required: true, select: false },
});
module.exports = mongoose.model("AssetLogo", schema);
