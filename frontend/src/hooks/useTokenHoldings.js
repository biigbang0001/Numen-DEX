import { useEffect, useState } from "react";
import { getTokenBalance } from "../services/balance";

export default function useTokenHoldings(tokens, account) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (!account || !tokens.length) return;
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      const balances = new Map();
      let next = 0;
      async function read() {
        while (active && next < tokens.length) {
          const token = tokens[next++];
          const key = token.address.toLowerCase();
          try {
            balances.set(key, (await getTokenBalance({ token, account })).raw);
          } catch {
            balances.set(key, null);
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(tokens.length, 6) }, read));
      if (active) setSnapshot({ account, tokens, balances });
      pending = false;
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
  }, [account, tokens]);
  return account && snapshot?.account === account && snapshot.tokens === tokens ? snapshot.balances : null;
}
