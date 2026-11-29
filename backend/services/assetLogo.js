const { crc32, deflateSync } = require("node:zlib");
const { ethers } = require("ethers");
const { LOGO_SIZE } = require("../../config/assetLogo.mjs");

const pixelBytes = LOGO_SIZE * LOGO_SIZE * 4;
const authorityAbi = [
  "function owner() view returns(address)",
  "function hasRole(bytes32,address) view returns(bool)",
];

function decodePixels(base64) {
  if (typeof base64 !== "string" || base64.length !== Math.ceil(pixelBytes / 3) * 4) return null;
  const bytes = Buffer.from(base64, "base64");
  return bytes.length === pixelBytes && bytes.toString("base64") === base64 ? bytes : null;
}

function pngChunk(name, bytes) {
  const data = Buffer.concat([Buffer.from(name), bytes]);
  const chunk = Buffer.alloc(8 + data.length);
  chunk.writeUInt32BE(bytes.length, 0);
  data.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(data), chunk.length - 4);
  return chunk;
}

// Encode fixed-size RGBA pixels. Original files and their metadata never enter storage.
function encodeLogo(pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(LOGO_SIZE, 0);
  header.writeUInt32BE(LOGO_SIZE, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = LOGO_SIZE * 4;
  const rows = Buffer.alloc(LOGO_SIZE * (stride + 1));
  for (let y = 0; y < LOGO_SIZE; y++) pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(rows)), pngChunk("IEND", Buffer.alloc(0))]);
}

async function logoPermission(rpc, asset, account, operator) {
  const at = { blockTag: "finalized" };
  if ((await rpc.getCode(asset, at.blockTag)) === "0x") return "missing";
  if (account.toLowerCase() === operator.toLowerCase()) return "allowed";
  const contract = new ethers.Contract(asset, authorityAbi, rpc);
  const [owner, admin, metadata] = await Promise.all([
    contract.owner(at).catch(() => null),
    contract.hasRole(ethers.ZeroHash, account, at).catch(() => false),
    contract.hasRole(ethers.id("METADATA_ROLE"), account, at).catch(() => false),
  ]);
  return owner?.toLowerCase() === account.toLowerCase() || admin || metadata ? "allowed" : "denied";
}

module.exports = { decodePixels, encodeLogo, logoPermission };
