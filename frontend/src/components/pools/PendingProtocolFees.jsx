import { useEffect, useState } from "react";
import { ZeroAddress } from "ethers";
import { getPendingProtocolFees } from "../../services/positions";
import { formatTokenUnits } from "../../services/balance";

export default function PendingProtocolFees({ pairAddress, token0, token1, account }) {
  const [snapshot, setSnapshot] = useState();

  useEffect(() => {
    let active = true;
    let running = false;
    async function refresh() {
      if (running || document.hidden) return;
      running = true;
      try {
        const result = await getPendingProtocolFees({ pairAddress, token0, token1 });
        if (active) setSnapshot(result);
      } catch {
        if (active) setSnapshot(null);
      } finally {
        running = false;
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pairAddress, token0, token1]);

  let amount = "Loading…";
  let note = "";
  if (snapshot === null) {
    amount = "Unavailable";
    note = "The network read will retry automatically.";
  } else if (snapshot) {
    const receivesFees = snapshot.recipient.toLowerCase() === account.toLowerCase();
    amount = `${formatTokenUnits(receivesFees ? snapshot.liquidity : 0n, 18)} LP`;
    if (receivesFees) note = "Estimated payout to your wallet when anyone next adds or removes liquidity in this pool.";
    else if (snapshot.recipient === ZeroAddress) note = "Protocol fees are switched off.";
    else note = "The factory currently pays another wallet.";
  }
  return (
    <div className="pool-detail-stat-block pool-protocol-fees">
      <span className="pool-detail-stat-label">Pending protocol fees</span>
      <strong className="pool-detail-stat-large" aria-live="polite">{amount}</strong>
      {note && <small>{note}</small>}
      {snapshot && <small>Finalized block {snapshot.blockNumber.toLocaleString("en-US")}</small>}
    </div>
  );
}
