const express = require("express");
const { ethers } = require("ethers");
const { logoTypes, logoDomain } = require("../../config/assetLogo.mjs");
const project = require("../../config/project.json");
const AssetLogo = require("../models/AssetLogo.model");
const { provider } = require("../services/rpc");
const { decodePixels, encodeLogo, logoPermission } = require("../services/assetLogo");

const handle = (fn) => (req, res, next) => fn(req, res).catch(next);
const fail = (res, status, error) => res.status(status).json({ success: false, error });

module.exports = function assetLogos({ storage = AssetLogo, rpc = provider, factory = process.env.FACTORY_ADDRESS, operator = project.operator } = {}) {
  const router = express.Router();
  router.param("address", (req, res, next, value) => {
    if (!ethers.isAddress(value)) return fail(res, 400, "Invalid asset address.");
    req.asset = value.toLowerCase();
    next();
  });

  router.get("/", handle(async (_req, res) => {
    const rows = await storage.find({}, "_id version").lean();
    res.set("Cache-Control", "no-cache").json({ success: true, data: Object.fromEntries(rows.map(r => [r._id, r.version])) });
  }));

  router.get("/:address/:version.png", handle(async (req, res) => {
    const version = Number(req.params.version);
    if (!Number.isSafeInteger(version) || version < 1) return fail(res, 404, "Logo not found.");
    const row = await storage.findOne({ _id: req.asset, version }).select("+png");
    if (!row) return fail(res, 404, "Logo not found.");
    res.set("Cache-Control", "public, max-age=31536000, immutable").type("png").send(row.png);
  }));

  router.get("/:address", handle(async (req, res) => {
    if (!ethers.isAddress(req.query.account)) return fail(res, 400, "Invalid wallet address.");
    const [row, permission] = await Promise.all([storage.findById(req.asset, "version").lean(), logoPermission(rpc, req.asset, req.query.account, operator)]);
    res.set("Cache-Control", "no-store").json({ success: true, data: { version: row?.version ?? 0, permission } });
  }));

  router.put("/:address", handle(async (req, res) => {
    const { pixels, signature, version, deadline } = req.body || {};
    const bytes = decodePixels(pixels);
    const now = Math.floor(Date.now() / 1000);
    if (!bytes || !Number.isSafeInteger(version) || version < 0 || version >= 0xffffffff ||
        !Number.isSafeInteger(deadline) || deadline < now || deadline > now + 900) return fail(res, 400, "Invalid image or expired logo request.");
    const imageHash = ethers.keccak256(bytes);
    const value = { asset: req.asset, imageHash, version, deadline };
    let account;
    try { account = ethers.verifyTypedData(logoDomain(project.chainId, factory), logoTypes, value, signature); }
    catch { return fail(res, 400, "Invalid logo signature."); }
    if (await logoPermission(rpc, req.asset, account, operator) !== "allowed") return fail(res, 403, "This wallet cannot manage this asset logo.");
    let saved;
    try {
      saved = await storage.findOneAndUpdate({ _id: req.asset, version }, {
        $set: { png: encodeLogo(bytes), imageHash, version: version + 1 },
      }, { new: true, upsert: version === 0, setDefaultsOnInsert: false });
    } catch (err) { if (err.code !== 11000) throw err; }
    if (!saved) {
      const current = await storage.findById(req.asset, "version imageHash").lean();
      if (current?.version !== version + 1 || current.imageHash !== imageHash) return fail(res, 409, "The logo changed. Review the current logo and try again.");
    }
    res.set("Cache-Control", "no-store").json({ success: true, data: { version: version + 1 } });
  }));
  return router;
};
