import { formatDisplayBalance, formatTokenUnits } from "../../services/balance";
import "./TokenHolding.css";

export default function TokenHolding({ raw, token }) {
  if (raw == null) {
    const status = raw === null ? "Balance unavailable" : "Loading balance";
    return <span className="selector-holding" aria-label={status} title={status}>{raw === null ? "—" : "…"}</span>;
  }
  const decimals = token.decimals ?? 18;
  const exact = formatTokenUnits(raw, decimals);
  let amount = formatDisplayBalance(raw, decimals);
  if (raw > 0n && raw * 100_000n < 10n ** BigInt(decimals)) {
    amount = "<" + (0.00001).toLocaleString(undefined, { maximumFractionDigits: 5 });
  }
  return <span className="selector-holding" title={exact + " " + token.symbol} aria-label={`Balance ${exact} ${token.symbol}`}>{amount}</span>;
}
