import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  ZeroAddress,
  getAddress,
  isAddress,
} from "ethers";

import { CONTRACT_ADDRESSES, NUMEN_NETWORK } from "../config/network";
import sendEstimatedTransaction from "./sendEstimatedTransaction";

const NUMEN_CHAIN_ID = NUMEN_NETWORK.chainId;
const NUMEN_RPC_URL = NUMEN_NETWORK.rpcUrls[0];
const FACTORY_ADDRESS = CONTRACT_ADDRESSES.FACTORY;

const FACTORY_ABI = [
  "function getPair(address tokenA, address tokenB) external view returns (address pair)",
  "function createPair(address tokenA, address tokenB) external returns (address pair)",
  "function allPairsLength() external view returns (uint256)",
  "event PairCreated(address indexed token0, address indexed token1, address pair, uint256)",
];

/*
 * Static public provider.
 *
 * Used for read-only calls such as getPair().
 * This means checking whether a pool exists
 * does not require MetaMask.
 */
const readProvider =
  new JsonRpcProvider(
    NUMEN_RPC_URL,
    {
      name: "numen",
      chainId:
        NUMEN_CHAIN_ID,
    },
    {
      staticNetwork: true,
    }
  );

function normalizeAddress(
  address,
  label = "Token"
) {
  if (
    !address ||
    !isAddress(address)
  ) {
    throw new Error(
      `${label} address is invalid.`
    );
  }

  return getAddress(
    address
  );
}

function validatePair(
  tokenA,
  tokenB
) {
  const normalizedTokenA =
    normalizeAddress(
      tokenA,
      "Token A"
    );

  const normalizedTokenB =
    normalizeAddress(
      tokenB,
      "Token B"
    );

  if (
    normalizedTokenA.toLowerCase() ===
    normalizedTokenB.toLowerCase()
  ) {
    throw new Error(
      "A token cannot be paired with itself."
    );
  }

  return {
    tokenA:
      normalizedTokenA,

    tokenB:
      normalizedTokenB,
  };
}

function getInjectedEthereum() {
  if (
    typeof window ===
      "undefined" ||
    !window.ethereum
  ) {
    throw new Error(
      "MetaMask or another EVM wallet was not detected."
    );
  }

  return window.ethereum;
}

async function getWalletContext() {
  const ethereum =
    getInjectedEthereum();

  const provider =
    new BrowserProvider(
      ethereum
    );

  const network =
    await provider.getNetwork();

  if (
    network.chainId !==
    BigInt(
      NUMEN_CHAIN_ID
    )
  ) {
    throw new Error(
      "Please switch your wallet to Numen Network."
    );
  }

  const signer =
    await provider.getSigner();

  const account =
    await signer.getAddress();

  return {
    provider,
    signer,
    account,
  };
}

/*
 * ========================================
 * GET EXISTING PAIR
 * ========================================
 *
 * Read-only.
 *
 * Returns:
 *
 * null
 *
 * or:
 *
 * 0xPairAddress
 */
export async function getExistingPair({
  tokenA,
  tokenB,
}) {
  const validated =
    validatePair(
      tokenA,
      tokenB
    );

  const factory =
    new Contract(
      FACTORY_ADDRESS,
      FACTORY_ABI,
      readProvider
    );

  const pairAddress =
    await factory.getPair(
      validated.tokenA,
      validated.tokenB
    );

  if (
    !pairAddress ||
    pairAddress ===
      ZeroAddress
  ) {
    return null;
  }

  return getAddress(
    pairAddress
  );
}

/*
 * ========================================
 * CREATE POOL
 * ========================================
 *
 * Flow:
 *
 * 1. Validate token addresses
 * 2. Make sure tokens are different
 * 3. Check Factory.getPair()
 * 4. If pair exists, return it
 * 5. Verify wallet is on Numen
 * 6. Call Factory.createPair()
 * 7. Wait for confirmation
 * 8. Read new pair address from Factory
 */
export async function createPool({
  tokenA,
  tokenB,
}) {
  const validated =
    validatePair(
      tokenA,
      tokenB
    );

  const args = [validated.tokenA, validated.tokenB];
  const existing = (address, account = null) => ({
    success: false,
    alreadyExists: true,
    pairAddress: getAddress(address),
    ...validated,
    transactionHash: null,
    account,
    receipt: null,
  });

  const existingPair = await getExistingPair(validated);
  if (existingPair) return existing(existingPair);

  const { signer, account } = await getWalletContext();
  const factory = new Contract(FACTORY_ADDRESS, FACTORY_ABI, signer);
  const before = await factory.getPair(...args);
  if (before !== ZeroAddress) return existing(before, account);

  let transaction;
  let receipt;
  try {
    transaction = await sendEstimatedTransaction(factory.createPair, args, signer);
    receipt = await transaction.wait();
  } catch (error) {
    // Another wallet may create the pair during estimation or before this transaction is included.
    if (error?.code === "CALL_EXCEPTION") {
      const blockTag = error.receipt?.blockNumber ?? "latest";
      const pair = await factory.getPair(...args, { blockTag }).catch(() => null);
      if (pair && pair !== ZeroAddress) return existing(pair, account);
    }
    throw error;
  }

  if (!receipt || Number(receipt.status) !== 1) {
    throw new Error("Numen did not confirm the creation of this pool.");
  }
  const createdPair = await factory.getPair(...args, { blockTag: receipt.blockNumber });
  if (createdPair === ZeroAddress) {
    throw new Error("The factory did not record the pair in the confirmed block.");
  }

  return {
    success: true,
    alreadyExists: false,

    pairAddress:
      getAddress(
        createdPair
      ),

    tokenA:
      validated.tokenA,

    tokenB:
      validated.tokenB,

    transactionHash:
      transaction.hash,

    account,

    receipt,
  };
}

/*
 * ========================================
 * EXPORT CONSTANTS
 * ========================================
 */

export {
  FACTORY_ADDRESS,
  FACTORY_ABI,
  NUMEN_CHAIN_ID,
  NUMEN_RPC_URL,
};
