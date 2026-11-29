const { ethers } = require("ethers");
const { poolFees } = require("../../config/project.json");
const { provider } = require("./rpc");

const feeAbi = ["function feeTo() view returns (address)"];
let cached;
let expiresAt = 0;

async function readPoolFees(rpc, factoryAddress) {
  const factory = new ethers.Contract(factoryAddress, feeAbi, rpc);
  const [code, recipient] = await Promise.allSettled([
    rpc.getCode(factoryAddress, "finalized"),
    factory.feeTo({ blockTag: "finalized" }),
  ]);
  // The factory embeds the pair creation code, including its immutable swap rate.
  if (code.status !== "fulfilled" || ethers.keccak256(code.value) !== poolFees.factoryCodeHash) {
    return { swapFeeBps: null, protocolFeeBps: null };
  }
  const { swapFeeBps, protocolShareDivisor } = poolFees;
  if (recipient.status !== "fulfilled") return { swapFeeBps, protocolFeeBps: null };
  const protocolFeeBps = recipient.value === ethers.ZeroAddress ? 0 : swapFeeBps / protocolShareDivisor;
  return { swapFeeBps, protocolFeeBps };
}

function getPoolFees() {
  if (!cached || Date.now() >= expiresAt) {
    expiresAt = Date.now() + 15_000;
    cached = readPoolFees(provider, process.env.FACTORY_ADDRESS);
  }
  return cached;
}

module.exports = { getPoolFees, readPoolFees };
