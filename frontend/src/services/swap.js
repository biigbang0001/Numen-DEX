import sendEstimatedTransaction from "./sendEstimatedTransaction";
import {
  BrowserProvider,
  Contract,
} from "ethers";

import {
  CONTRACT_ADDRESSES,
  NUMEN_NETWORK,
} from "../config/network";

const ERC20_ABI = [
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
];

const ROUTER_ABI = [
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
  "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
];

function getEthereum() {
  if (
    typeof window ===
    "undefined"
  ) {
    return null;
  }

  return (
    window.ethereum ||
    null
  );
}

function normalizeAddress(
  address
) {
  return String(
    address || ""
  ).trim();
}

function normalizeRawAmount(
  value,
  label
) {
  try {
    const amount =
      BigInt(
        String(value)
      );

    if (amount <= 0n) {
      throw new Error();
    }

    return amount;
  } catch {
    throw new Error(
      `${label} is invalid.`
    );
  }
}

function normalizePath(
  path
) {
  if (
    !Array.isArray(path) ||
    path.length < 2
  ) {
    throw new Error(
      "Swap route is invalid."
    );
  }

  const normalized =
    path.map(
      normalizeAddress
    );

  if (
    normalized.some(
      (address) =>
        !address
    )
  ) {
    throw new Error(
      "Swap route contains an invalid token address."
    );
  }

  return normalized;
}

async function getWalletContext() {
  const ethereum =
    getEthereum();

  if (!ethereum) {
    throw new Error(
      "MetaMask was not detected."
    );
  }

  const provider =
    new BrowserProvider(
      ethereum
    );

  const network =
    await provider.getNetwork();

  if (
    Number(
      network.chainId
    ) !==
    NUMEN_NETWORK.chainId
  ) {
    throw new Error(
      "Please switch to Numen Network."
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

export async function getTokenAllowance({
  tokenAddress,
  owner,
}) {
  const normalizedToken =
    normalizeAddress(
      tokenAddress
    );

  const normalizedOwner =
    normalizeAddress(
      owner
    );

  if (!normalizedToken) {
    throw new Error(
      "Token address is required."
    );
  }

  if (!normalizedOwner) {
    throw new Error(
      "Wallet address is required."
    );
  }

  const {
    signer,
  } =
    await getWalletContext();

  const token =
    new Contract(
      normalizedToken,
      ERC20_ABI,
      signer
    );

  const allowance =
    await token.allowance(
      normalizedOwner,
      CONTRACT_ADDRESSES.ROUTER
    );

  return BigInt(
    allowance.toString()
  );
}

export async function approveRouter({
  tokenAddress,
  amountRaw,
}) {
  const normalizedToken =
    normalizeAddress(
      tokenAddress
    );

  if (!normalizedToken) {
    throw new Error(
      "Token address is required."
    );
  }

  const {
    signer,
  } =
    await getWalletContext();

  const token =
    new Contract(
      normalizedToken,
      ERC20_ABI,
      signer
    );

  const approvalAmount = BigInt(String(amountRaw));
  if (approvalAmount <= 0n) throw new Error("Invalid approval amount");

  const transaction = await sendEstimatedTransaction(
    token.approve, [CONTRACT_ADDRESSES.ROUTER, approvalAmount], signer
  );

  const receipt =
    await transaction.wait();

  if (
    !receipt ||
    Number(
      receipt.status
    ) !== 1
  ) {
    throw new Error(
      "Token approval failed."
    );
  }

  return {
    hash:
      transaction.hash,

    receipt,
  };
}

function toSlippageBps(
  slippage
) {
  const value =
    Number(slippage);

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 100
  ) {
    throw new Error(
      "Slippage is invalid."
    );
  }

  return BigInt(
    Math.round(value * 100)
  );
}

export async function executeTokenSwap({
  amountInRaw,
  slippage,
  path,
  recipient,
  deadlineMinutes = 30,
}) {
  const amountIn =
    normalizeRawAmount(
      amountInRaw,
      "Input amount"
    );

  const slippageBps =
    toSlippageBps(
      slippage
    );

  const normalizedPath =
    normalizePath(
      path
    );

  const {
    signer,
    account,
  } =
    await getWalletContext();

  const destination =
    normalizeAddress(
      recipient
    ) ||
    account;

  const parsedDeadline =
    Number(
      deadlineMinutes
    );

  const safeDeadlineMinutes =
    Number.isFinite(
      parsedDeadline
    ) &&
    parsedDeadline > 0
      ? Math.min(
          parsedDeadline,
          1440
        )
      : 30;

  const deadline =
    Math.floor(
      Date.now() /
        1000
    ) +
    Math.floor(
      safeDeadlineMinutes *
        60
    );

  const router =
    new Contract(
      CONTRACT_ADDRESSES.ROUTER,
      ROUTER_ABI,
      signer
    );

  const amounts =
    await router.getAmountsOut(
      amountIn,
      normalizedPath
    );

  const amountOutMin =
    (amounts[amounts.length - 1] *
      (10000n - slippageBps)) /
    10000n;

  if (amountOutMin <= 0n) {
    throw new Error(
      "Output amount is too small."
    );
  }

  const transaction = await sendEstimatedTransaction(
    router.swapExactTokensForTokens,
    [amountIn, amountOutMin, normalizedPath, destination, deadline],
    signer
  );

  const receipt =
    await transaction.wait();

  if (
    !receipt ||
    Number(
      receipt.status
    ) !== 1
  ) {
    throw new Error(
      "Swap transaction failed."
    );
  }

  return {
    hash:
      transaction.hash,

    receipt,

    gasUsed:
      receipt.gasUsed
        ?.toString() ||
      null,

    gasLimit: transaction.gasLimit.toString(),
  };
}