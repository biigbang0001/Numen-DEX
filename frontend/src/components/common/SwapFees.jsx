import { useEffect, useState } from "react";
import { FeesContext, unavailable, useSwapFees } from "../../hooks/useSwapFees";
import { getSwapFees } from "../../services/api";

export function SwapFeesProvider({ children }) {
  const [fees, setFees] = useState({ ...unavailable, loading: true });

  useEffect(() => {
    let request;
    async function refresh() {
      if (request || document.hidden) return;
      const current = new AbortController();
      request = current;
      const timeout = window.setTimeout(() => current.abort(), 10_000);
      try {
        const data = await getSwapFees(current.signal);
        if (request === current) setFees(data);
      } catch {
        if (request === current) setFees(unavailable);
      } finally {
        window.clearTimeout(timeout);
        if (request === current) request = null;
      }
    }
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      request?.abort();
      request = null;
    };
  }, []);

  return <FeesContext.Provider value={fees}>{children}</FeesContext.Provider>;
}

function percent(bps) {
  return `${(bps / 100).toFixed(2)}%`;
}

export function PoolFeeRate() {
  const { swapFeeBps } = useSwapFees();
  return swapFeeBps === null ? "—" : percent(swapFeeBps);
}

export function SwapFeeNotice() {
  const { swapFeeBps, protocolFeeBps, loading } = useSwapFees();
  if (loading) return <>Checking swap fees… Network gas applies separately.</>;
  if (swapFeeBps === null) return <>Swap fee unavailable. Network gas applies separately.</>;
  if (swapFeeBps === 0) return <>No DEX swap fee. Network gas applies separately.</>;
  return (
    <>
      Swap fee <strong>{percent(swapFeeBps)} per pool</strong>
      {protocolFeeBps === null && ". Protocol share unavailable. "}
      {protocolFeeBps === 0 && ". Liquidity providers receive the full fee. "}
      {protocolFeeBps > 0 && `, including about ${percent(protocolFeeBps)} for the protocol. `}
      Network gas applies separately.
    </>
  );
}
