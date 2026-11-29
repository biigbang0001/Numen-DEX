const amountFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

export function poolToken(pool, key) {
  const token = pool?.[key];
  return {
    address: String(token?.address || (typeof token === "string" ? token : pool?.[key + "Address"]) || "").toLowerCase(),
    symbol: token?.symbol || pool?.[key + "Symbol"] || "TOKEN",
    decimals: token?.decimals ?? pool?.[key + "Decimals"],
  };
}

function decimal(value) {
  if (value == null || !/^\d+(?:\.\d+)?$/.test(String(value))) return null;
  const [whole, fraction = ""] = String(value).split(".");
  const digits = fraction.replace(/0+$/, "");
  return digits ? whole + "." + digits : whole;
}

function rawAmount(value, decimals) {
  if (value == null || !/^\d+$/.test(String(value)) || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) return null;
  const digits = String(value).padStart(decimals + 1, "0");
  return decimal(decimals ? digits.slice(0, -decimals) + "." + digits.slice(-decimals) : digits);
}

function swapLeg(swap, pool, index) {
  const key = "token" + index;
  const nested = typeof swap[key] === "object" ? swap[key] : null;
  const token = { ...poolToken(pool, key), ...nested };
  const input = decimal(nested?.amountIn) ?? rawAmount(swap["amount" + index + "In"], token.decimals);
  const output = decimal(nested?.amountOut) ?? rawAmount(swap["amount" + index + "Out"], token.decimals);
  const amount = decimal(nested?.amount) ?? (input && input !== "0" ? input : output);
  return { ...token, amount, input, output };
}

export function normalizeSwap(swap, pool) {
  const token0 = swapLeg(swap, pool, 0);
  const token1 = swapLeg(swap, pool, 1);
  const paid = [token0, token1].find(token => token.input && token.input !== "0" && token.output === "0");
  const received = [token0, token1].find(token => token.output && token.output !== "0" && token.input === "0");
  const txHash = swap.transactionHash || swap.txHash || "";
  return {
    id: `${txHash || pool?.pairAddress || "swap"}-${swap.logIndex ?? swap.blockNumber ?? 0}`,
    txHash, type: "swap", timestamp: swap.blockTimestamp || swap.timestamp || null,
    usd: swap.usd ?? swap.amountUsd ?? swap.valueUsd ?? null,
    token0, token1, tokenIn: swap.tokenIn || paid?.symbol, tokenOut: swap.tokenOut || received?.symbol,
    recipient: swap.to || "",
  };
}

export function formatSwapAmount(value) {
  if (value == null) return "—";
  if (/^0\.0{6}/.test(value)) return "<0.000001";
  return amountFormat.format(value);
}
