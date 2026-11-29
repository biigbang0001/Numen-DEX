const assert = require("node:assert/strict");
const { inflateSync } = require("node:zlib");
const { ethers } = require("hardhat");
const { LOGO_SIZE } = require("../../config/assetLogo.mjs");
const { decodePixels, encodeLogo, logoPermission } = require("../../backend/services/assetLogo");

describe("DEX asset logos", function () {
  it("fits off-center artwork by its alpha bounds and preserves translucent edges", async function () {
    const { artworkFrame } = await import("../../frontend/src/services/logoArtwork.js");
    const pixels = new Uint8Array(72 * 72 * 4);
    pixels[(18 * 72 + 18) * 4 + 3] = 1;
    pixels[(52 * 72 + 53) * 4 + 3] = 255;
    assert.deepEqual(artworkFrame(pixels, 72), { scale: 2, x: -36, y: -35 });
    const tall = new Uint8Array(8 * 8 * 4);
    tall[(1 * 8 + 5) * 4 + 3] = tall[(4 * 8 + 5) * 4 + 3] = 255;
    assert.deepEqual(artworkFrame(tall, 8), { scale: 2, x: -7, y: -2 });
  });

  it("keeps fully covered artwork at its original size and detects an empty image", async function () {
    const { artworkFrame } = await import("../../frontend/src/services/logoArtwork.js");
    const pixels = new Uint8Array(4 * 4 * 4).fill(255);
    assert.deepEqual(artworkFrame(pixels, 4), { scale: 1, x: 0, y: 0 });
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 0;
    assert.equal(artworkFrame(pixels, 4), null);
  });

  it("accepts a complete square of pixels and serves it as a bounded PNG", function () {
    const rgba = Buffer.alloc(LOGO_SIZE * LOGO_SIZE * 4, 85);
    assert.equal(decodePixels("not an image"), null);
    assert.deepEqual(decodePixels(rgba.toString("base64")), rgba);
    const png = encodeLogo(rgba);
    assert.equal(png.readUInt32BE(16), LOGO_SIZE);
    assert.equal(png.readUInt32BE(20), LOGO_SIZE);
    const start = png.indexOf(Buffer.from("IDAT"));
    const pixels = inflateSync(png.subarray(start + 4, start + 4 + png.readUInt32BE(start - 4)));
    assert.equal(pixels.length, (LOGO_SIZE * 4 + 1) * LOGO_SIZE);
    assert.deepEqual(pixels.subarray(1, 1 + LOGO_SIZE * 4), rgba.subarray(0, LOGO_SIZE * 4));
  });
  it("reads current contract roles and permits the operator to curate existing assets", async function () {
    const [admin, manager, other, operator] = await ethers.getSigners();
    const registry = await ethers.deployContract("NumenAssetRegistry");
    await registry.waitForDeployment();
    const asset = await ethers.deployContract("NumenFungibleAsset", [{
      name: "Logo test", symbol: "LOGO", decimals: 18, initialSupply: 1000n, maxSupply: 1000n, supplyModel: 1,
      mintable: false, burnable: true, pausable: false, permitEnabled: false, votesEnabled: false, objectBindingEnabled: false,
      category: 3, representation: 1, metadataURI: "", metadataHash: ethers.ZeroHash, creator: admin.address,
      admin: admin.address, initialRecipient: admin.address, mintAuthority: ethers.ZeroAddress, pauseAuthority: ethers.ZeroAddress,
      metadataAuthority: manager.address, registry: await registry.getAddress(),
    }]);
    await asset.waitForDeployment();
    const address = await asset.getAddress();
    const check = who => logoPermission(ethers.provider, address, who.address, operator.address);
    assert.equal(await check(operator), "allowed");
    assert.equal(await check(admin), "allowed");
    assert.equal(await check(other), "denied");
    assert.equal(await check(manager), "allowed");
    await (await asset.revokeRole(ethers.id("METADATA_ROLE"), manager.address)).wait();
    assert.equal(await check(manager), "denied");
    assert.equal(await logoPermission(ethers.provider, other.address, operator.address, operator.address), "missing");
  });
});
