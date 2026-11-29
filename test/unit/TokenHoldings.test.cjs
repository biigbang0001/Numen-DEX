const assert = require("node:assert/strict");

describe("Token selector balances", function () {
  let sort;
  before(async function () { ({ sortByHoldings: sort } = await import("../../frontend/src/services/tokenHoldings.js")); });
  it("sorts by token units across decimals and keeps zero ahead of an unavailable balance", function () {
    const list = [
      { address: "0xA", decimals: 18 }, { address: "0xB", decimals: 0 },
      { address: "0xC", decimals: 24 }, { address: "0xD", decimals: 0 },
      { address: "0xE", decimals: 18 },
    ];
    const balances = new Map([["0xa", 1979n * 10n ** 18n], ["0xb", 4759058053n],
      ["0xc", 1n], ["0xd", 0n], ["0xe", null]]);
    assert.deepEqual(sort(list, balances).map(t => t.address), ["0xB", "0xA", "0xC", "0xD", "0xE"]);
    assert.equal(sort(list, null), list);
  });
  it("orders balances that differ by one smallest unit above floating-point precision", function () {
    const list = [{ address: "a", decimals: 18 }, { address: "b", decimals: 18 }];
    assert.equal(sort(list, new Map([["a", 10n ** 40n], ["b", 10n ** 40n + 1n]]))[0].address, "b");
  });
});
