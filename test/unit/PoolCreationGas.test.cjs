const assert = require("node:assert/strict");

describe("Numen gas estimation in the wallet", function () {
  const tokens = ["NUMN", "NPO"];
  const account = "sender";
  let submit;
  before(async function () {
    submit = (await import("../../frontend/src/services/sendEstimatedTransaction.js")).default;
  });

  function wallet(estimate, blockLimit, args = tokens) {
    const requests = [];
    const create = async (...call) => { requests.push(call); return "submitted"; };
    create.estimateGas = async (...call) => {
      assert.deepEqual(call, [...args, { from: account }]);
      if (estimate instanceof Error) throw estimate;
      return estimate;
    };
    const provider = { getBlock: async () => ({ gasLimit: blockLimit }) };
    return { requests, run: () => submit(create, args, { provider, getAddress: async () => account }) };
  }

  it("uses the live NUMN/NPO estimate with headroom for the submitted call", async function () {
    const tx = wallet(6_257_944n, 30_000_000n);
    assert.equal(await tx.run(), "submitted");
    assert.deepEqual(tx.requests, [[...tokens, { gasLimit: 7_196_636n }]]);
  });
  it("bounds the headroom by the block limit", async function () {
    const tx = wallet(9_900_000n, 10_000_000n);
    await tx.run();
    assert.deepEqual(tx.requests, [[...tokens, { gasLimit: 10_000_000n }]]);
  });
  it("uses the asset factory estimate when a contract needs more than eight million gas", async function () {
    const config = { name: "Asset", symbol: "ASSET" };
    const tx = wallet(12_566_824n, 30_000_000n, [config]);
    await tx.run();
    assert.deepEqual(tx.requests, [[config, { gasLimit: 14_451_848n }]]);
  });
  it("stops before asking the wallet to send when simulation fails or cannot fit", async function () {
    for (const estimate of [new Error("simulation reverted"), 0n, 10_000_001n]) {
      const tx = wallet(estimate, 10_000_000n);
      await assert.rejects(tx.run());
      assert.deepEqual(tx.requests, []);
    }
  });
});
