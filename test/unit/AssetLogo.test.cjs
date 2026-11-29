const assert = require("node:assert/strict");
const { inflateSync } = require("node:zlib");
const { ethers } = require("hardhat");
const { LOGO_SIZE } = require("../../config/assetLogo.mjs");
const { decodePixels, encodeLogo, logoPermission } = require("../../backend/services/assetLogo");

describe("DEX asset logos", function () {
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
