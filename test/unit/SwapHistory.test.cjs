const assert = require("node:assert/strict");

describe("Amounts in Explore swap history", function () {
  const pool = { token0Symbol: "NUMN", token0Decimals: 18, token1Symbol: "NPO", token1Decimals: 0 };
  let history;
  before(async function () { history = await import("../../frontend/src/services/swapHistory.js"); });

  it("renders both legs of the indexed NUMN/NPO swap", function () {
    const swap = history.normalizeSwap({
      transactionHash: "tx", logIndex: 8, sender: "router", to: "trader",
      token0: { amount: "5000.0", amountIn: "5000.0", amountOut: "0.0" },
      token1: { amount: "4759058053", amountIn: "0", amountOut: "4759058053" },
    }, pool);
    assert.deepEqual([swap.tokenIn, swap.tokenOut, swap.id, swap.recipient], ["NUMN", "NPO", "tx-8", "trader"]);
    assert.equal(history.formatSwapAmount(swap.token0.amount), "5,000");
    assert.equal(history.formatSwapAmount(swap.token1.amount), "4,759,058,053");
  });

  it("reads reverse-direction raw logs using each token's precision", function () {
    const swap = history.normalizeSwap({ amount0In: "0", amount0Out: "1", amount1In: "9007199254740993", amount1Out: "0" }, pool);
    assert.deepEqual([swap.tokenIn, swap.tokenOut], ["NPO", "NUMN"]);
    assert.equal(swap.token0.amount, "0.000000000000000001");
    assert.equal(history.formatSwapAmount(swap.token0.amount), "<0.000001");
    assert.equal(history.formatSwapAmount(swap.token1.amount), "9,007,199,254,740,993");
  });

  it("distinguishes a recorded zero from an unavailable amount", function () {
    const swap = history.normalizeSwap({ token0: { amount: "0" } }, pool);
    assert.equal(history.formatSwapAmount(swap.token0.amount), "0");
    assert.equal(history.formatSwapAmount(swap.token1.amount), "—");
  });
});
