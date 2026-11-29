import {
  decodeAddress,
  encodeAddress,
  keccakAsU8a,
} from "@polkadot/util-crypto";

import {
  u8aToHex,
} from "@polkadot/util";

import { NUMEN_NETWORK } from "../config/network";

export const NUMEN_SS58_PREFIX = 14240;

export const NUMEN_EXPLORER_URL =
  "https://explorer.numen-network.org";


/* =========================================================
   EVM ADDRESS VALIDATION
   ========================================================= */

export function isEvmAddress(address) {
  if (!address) {
    return false;
  }

  const value =
    String(address).trim();

  return /^0x[a-fA-F0-9]{40}$/.test(
    value
  );
}


/* =========================================================
   NUMEN SS58 ADDRESS VALIDATION
   ========================================================= */

export function isNumenAddress(address) {
  if (!address) {
    return false;
  }

  try {
    return !String(address).trim().startsWith("0x") &&
      decodeAddress(String(address).trim(), false, NUMEN_SS58_PREFIX).length === 32;
  } catch {
    return false;
  }
}


/* =========================================================
   EVM -> NUMEN SS58
   ========================================================= */

export async function evmToNumenAddress(address, signal) {
  if (!isEvmAddress(address)) throw new Error("Invalid EVM address.");
  const response = await fetch(NUMEN_NETWORK.rpcUrls[0], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "state_call",
      params: ["ReviveApi_account_id", String(address).trim().toLowerCase()] }),
    signal,
  });
  if (!response.ok) throw new Error("Could not resolve the Numen account.");
  const { result } = await response.json();
  if (!/^0x[0-9a-f]{64}$/i.test(result)) throw new Error("Invalid account from the Numen node.");
  return encodeAddress(result, NUMEN_SS58_PREFIX);
}

export function numenToEvmAddress(address) {
  if (!isNumenAddress(address)) throw new Error("Invalid Numen address.");
  const id = decodeAddress(String(address).trim());
  // Revive preserves the H160 of a padded Ethereum account and hashes native accounts.
  return u8aToHex(id.subarray(20).every((byte) => byte === 0xee)
    ? id.subarray(0, 20) : keccakAsU8a(id, 256).subarray(12));
}

function normalizeSs58(address) {
  const id = decodeAddress(String(address).trim());
  if (id.length !== 32) throw new Error("Invalid Numen account ID.");
  return encodeAddress(id, NUMEN_SS58_PREFIX);
}

export async function normalizeNumenAddress(address) {
  return isEvmAddress(address) ? evmToNumenAddress(address) : normalizeSs58(address);
}

export function getNumenAccountExplorerUrl(address) {
  if (isEvmAddress(address)) return NUMEN_EXPLORER_URL + "/address/" + String(address).trim().toLowerCase();
  return NUMEN_EXPLORER_URL + "/account/" + encodeURIComponent(normalizeSs58(address));
}


/* =========================================================
   TRANSACTION EXPLORER URL
   ========================================================= */

export function getNumenTransactionExplorerUrl(
  txHash
) {
  if (!txHash) {
    throw new Error(
      "Transaction hash is required."
    );
  }

  return (
    `${NUMEN_EXPLORER_URL}/tx/` +
    encodeURIComponent(
      String(txHash).trim()
    )
  );
}


/* =========================================================
   BLOCK EXPLORER URL
   ========================================================= */

export function getNumenBlockExplorerUrl(
  blockNumber
) {
  if (
    blockNumber === undefined ||
    blockNumber === null ||
    blockNumber === ""
  ) {
    throw new Error(
      "Block number is required."
    );
  }

  return (
    `${NUMEN_EXPLORER_URL}/block/` +
    encodeURIComponent(
      String(blockNumber)
    )
  );
}


/* =========================================================
   SHORT ADDRESS
   ========================================================= */

export function shortenNumenAddress(
  address,
  start = 6,
  end = 4
) {
  if (!address) {
    return "";
  }

  const value =
    String(address);

  if (
    value.length <=
    start + end + 3
  ) {
    return value;
  }

  return (
    `${value.slice(0, start)}` +
    "..." +
    `${value.slice(-end)}`
  );
}