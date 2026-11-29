const assert = require("node:assert/strict");
const { Interface, getAddress } = require("ethers");

describe("Wallet token import", function () {
  const chainId = 32026;
  const account = "0x2222222222222222222222222222222222222222";
  const address = "0x1e144970cb478adeaddbdfced586eb38afb3e0f9";
  const image = "https://numen-dex.nitopool.online/api/asset-logos/" + address + "/1.png";
  const token = { address, symbol: "NPO", decimals: 0, image };
  let watchToken;
  before(async function () {
    ({ watchToken } = await import("../../frontend/src/services/watchToken.js"));
  });

  function wallet(overrides = {}) {
    const calls = [];
    const handlers = {
      eth_chainId: () => "0x7d1a",
      eth_accounts: () => [account],
      wallet_watchAsset: () => true,
      ...overrides,
    };
    return {
      calls,
      async request(call) {
        calls.push(call);
        assert.ok(handlers[call.method], "Unexpected method " + call.method);
        return handlers[call.method](call.params);
      },
    };
  }

  it("suggests the confirmed token with its zero decimals and published logo", async function () {
    const provider = wallet();
    assert.equal(await watchToken(provider, token, account, chainId), true);
    assert.deepEqual(provider.calls, [
      { method: "eth_chainId" }, { method: "eth_accounts" },
      { method: "wallet_watchAsset", params: { type: "ERC20", options: { address: getAddress(address), symbol: "NPO", decimals: 0, image } } },
    ]);
  });

  it("preserves the full symbol, omits an unpublished image and respects a declined request", async function () {
    const provider = wallet({ wallet_watchAsset: () => false });
    const metadata = { address, symbol: "FULLTOKENNAME1234", decimals: 18 };
    assert.equal(await watchToken(provider, metadata, account, chainId), false);
    assert.deepEqual(provider.calls.at(-1).params.options, { ...metadata, address: getAddress(address) });
  });

  it("stops before asking the wrong account, chain or a wallet the user has left", async function () {
    for (const [overrides, signal, error] of [
      [{ eth_chainId: () => "0x1" }, undefined, /Numen Network/],
      [{ eth_accounts: () => [] }, undefined, /account changed/],
      [{}, AbortSignal.abort(), /abort/i],
    ]) {
      const provider = wallet(overrides);
      await assert.rejects(watchToken(provider, token, account, chainId, signal), error);
      assert.ok(provider.calls.every(call => call.method !== "wallet_watchAsset"));
    }
  });

  it("reads an existing token's actual symbol and precision before import", async function () {
    const abi = new Interface(["function symbol() view returns (string)", "function decimals() view returns (uint8)"]);
    const provider = wallet({
      eth_call: ([tx]) => {
        assert.equal(tx.to.toLowerCase(), address);
        const { name } = abi.parseTransaction(tx);
        return abi.encodeFunctionResult(name, [name === "decimals" ? 0 : "NPO"]);
      },
    });
    await watchToken(provider, { address }, account, chainId);
    assert.deepEqual(provider.calls.at(-1).params.options, { address: getAddress(address), symbol: "NPO", decimals: 0 });
  });
});
