const assert = require("node:assert/strict");

describe("Public contract verification", function () {
  const router = "0x" + "Ab".repeat(20);
  const pool = "0x" + "cd".repeat(20);
  const originalFetch = globalThis.fetch;
  let getContractMatches;
  before(async function () {
    ({ getContractMatches } = await import("../../frontend/src/services/contractVerification.js"));
  });
  afterEach(function () { globalThis.fetch = originalFetch; });

  function mockLookup(results, detail, code = 200) {
    const urls = [];
    globalThis.fetch = async url => {
      urls.push(url);
      return url.includes("/contracts/") ? Response.json({ results }) : Response.json(detail, { status: code });
    };
    return urls;
  }

  it("reports creation and runtime independently and looks up older contracts by address", async function () {
    const full = { chainId: "32026", address: router, creationMatch: "exact_match", runtimeMatch: "exact_match" };
    const runtimeOnly = { chainId: "32026", address: pool, creationMatch: null, runtimeMatch: "exact_match" };
    const urls = mockLookup([full], runtimeOnly);
    const result = await getContractMatches(32026, [router, pool]);
    assert.deepEqual(result[router.toLowerCase()], { creation: "exact_match", runtime: "exact_match" });
    assert.deepEqual(result[pool], { creation: null, runtime: "exact_match" });
    assert.equal(urls.length, 2);
    assert.ok(urls[1].endsWith("/32026/" + pool));
  });

  it("separates a confirmed unverified address from an unavailable service or a mismatched record", async function () {
    const address = router.toLowerCase();
    const missing = { chainId: "32026", address, runtimeMatch: null, creationMatch: null };
    for (const [code, body, expected] of [
      [404, missing, { runtime: null, creation: null }],
      [429, {}, null],
      [200, { ...missing, address: pool, runtimeMatch: "exact_match" }, null],
      [200, { ...missing, chainId: "1", runtimeMatch: "exact_match" }, null],
    ]) {
      mockLookup([], body, code);
      assert.deepEqual((await getContractMatches(32026, [router]))[address], expected);
    }
  });
});
