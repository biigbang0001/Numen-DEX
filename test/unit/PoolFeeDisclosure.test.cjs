const assert = require("node:assert/strict");
const { artifacts, ethers } = require("hardhat");
const { readPoolFees } = require("../../backend/services/fees");
const { poolFees } = require("../../config/project.json");

describe("Public pool fee disclosure", function () {
  it("tracks the protocol switch while the pool keeps charging its swap rate", async function () {
    const [admin] = await ethers.getSigners();
    const factory = await ethers.deployContract("NumenDEXFactory", [admin.address]);
    const address = await factory.getAddress();
    await factory.waitForDeployment();
    assert.deepEqual(await readPoolFees(ethers.provider, address), { swapFeeBps: 30, protocolFeeBps: 5 });
    await (await factory.setFeeTo(ethers.ZeroAddress)).wait();
    assert.deepEqual(await readPoolFees(ethers.provider, address), { swapFeeBps: 30, protocolFeeBps: 0 });
  });

  it("recognizes the exact pool implementation and reports a missing fee recipient read as unknown", async function () {
    const { deployedBytecode } = await artifacts.readArtifact("NumenDEXFactory");
    assert.equal(ethers.keccak256(deployedBytecode), poolFees.factoryCodeHash);
    const rpc = {
      getCode: async () => deployedBytecode,
      call: async () => { throw new Error("RPC unavailable"); },
    };
    assert.deepEqual(await readPoolFees(rpc, ethers.ZeroAddress), { swapFeeBps: 30, protocolFeeBps: null });
    rpc.getCode = async () => "0x";
    assert.deepEqual(await readPoolFees(rpc, ethers.ZeroAddress), { swapFeeBps: null, protocolFeeBps: null });
  });
});
