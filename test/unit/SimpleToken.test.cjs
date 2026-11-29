const assert = require("node:assert/strict");
const { formatUnits, MaxUint256 } = require("ethers");

describe("Simple token creation", function () {
  let simpleTokenForm, validateSimpleToken;
  before(async function () {
    ({ simpleTokenForm, validateSimpleToken } = await import("../../frontend/src/services/simpleToken.js"));
  });

  it("uses the connected wallet and a fixed supply even after editing an advanced draft", function () {
    const account = "0x2222222222222222222222222222222222222222";
    const draft = {
      assetClass: "non-fungible", name: " Test ", symbol: " tok ", initialSupply: " 1.5 ",
      dexLogo: { name: "logo.png" }, decimals: 0, mintEnabled: true, pauseEnabled: true,
      physicalEnabled: true, properties: [{ key: "weight" }], adminAddress: "another wallet",
    };
    const form = simpleTokenForm(draft, account);
    assert.deepEqual(form, {
      assetClass: "fungible", name: "Test", symbol: "TOK", initialSupply: "1.5",
      dexLogo: draft.dexLogo, decimals: 18, supplyModel: "fixed", representation: 1,
      initialRecipient: account, adminAddress: account, metadataAuthority: account,
    });
  });

  it("validates the exact supply before wallet confirmation", function () {
    const form = { name: "Test", symbol: "T", decimals: 18 };
    for (const initialSupply of ["0.000000000000000001", formatUnits(MaxUint256, 18)]) {
      assert.equal(validateSimpleToken({ ...form, initialSupply }), "");
    }
    for (const initialSupply of ["", "0", "-1", "1e3", "0.0000000000000000001", formatUnits(MaxUint256 + 1n, 18)]) {
      assert.ok(validateSimpleToken({ ...form, initialSupply }));
    }
  });
});
