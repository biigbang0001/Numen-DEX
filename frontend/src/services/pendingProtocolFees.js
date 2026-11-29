import { Contract, ZeroAddress } from "ethers";

const factoryAbi = [
  "function feeTo() view returns (address)",
  "function getPair(address,address) view returns (address)",
];
const pairAbi = [
  "function getReserves() view returns (uint112,uint112,uint32)",
  "function kLast() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
];

function integerSqrt(value) {
  if (value < 2n) return value;
  let root = value;
  let next = (value + 1n) / 2n;
  while (next < root) {
    root = next;
    next = (root + value / root) / 2n;
  }
  return root;
}

// Match the integer square roots and final rounding in NumenDEXPair._mintFee.
export function pendingProtocolLiquidity(reserve0, reserve1, kLast, totalSupply) {
  if (kLast === 0n) return 0n;
  const rootK = integerSqrt(reserve0 * reserve1);
  const rootLast = integerSqrt(kLast);
  if (rootK <= rootLast) return 0n;
  return totalSupply * (rootK - rootLast) / (rootK * 5n + rootLast);
}

export async function readPendingProtocolFees(provider, factoryAddress, { pairAddress, token0, token1 }) {
  const block = await provider.getBlock("finalized");
  if (!block) throw new Error("Finalized block unavailable.");
  const atBlock = { blockTag: block.number };
  const factory = new Contract(factoryAddress, factoryAbi, provider);
  const pair = new Contract(pairAddress, pairAbi, provider);
  const [registeredPair, recipient, reserves, kLast, supply] = await Promise.all([
    factory.getPair(token0, token1, atBlock),
    factory.feeTo(atBlock),
    pair.getReserves(atBlock),
    pair.kLast(atBlock),
    pair.totalSupply(atBlock),
  ]);
  if (registeredPair.toLowerCase() !== pairAddress.toLowerCase()) {
    throw new Error("Pool is not registered with the DEX factory.");
  }
  const liquidity = recipient === ZeroAddress ? 0n : pendingProtocolLiquidity(reserves[0], reserves[1], kLast, supply);
  return { blockNumber: block.number, recipient, liquidity };
}
