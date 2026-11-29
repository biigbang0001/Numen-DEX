import { useEffect, useRef, useState } from "react";
import { NUMEN_NETWORK } from "../config/network";
import { watchToken } from "../services/watchToken";

function requestError(error, wallet) {
  const code = Number(error?.code);
  if (code === 4001) return "Import declined. You can add the token later.";
  if (code === 4200 || code === -32601 || code === -32602) {
    return `Use Import tokens in ${wallet} and paste the contract address.`;
  }
  if (code === -32002) return `Open ${wallet} to finish the pending request.`;
  if (error?.constructor === Error && !error.code) return error.message;
  return `Could not request the import. Try again or import the contract address in ${wallet}.`;
}

export default function useTokenImport() {
  const [feedback, setFeedback] = useState(null);
  const mounted = useRef(false);
  const active = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
    };
  }, []);

  const wallet = window.ethereum && !window.ethereum.isMetaMask ? "your wallet" : "MetaMask";

  async function request(token, account) {
    if (!mounted.current || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const key = { address: token.address.toLowerCase(), account: account?.toLowerCase() };
    setFeedback({ ...key, pending: true, message: `Check ${wallet} for the import request.` });
    let message;
    try {
      const accepted = await watchToken(window.ethereum, token, account, NUMEN_NETWORK.chainId, controller.signal);
      message = accepted ? `Import requested. Check the Tokens tab in ${wallet}.` : "Import declined. You can add the token later.";
    } catch (error) {
      message = requestError(error, wallet);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setFeedback({ ...key, pending: false, message });
    }
  }

  return { wallet, feedback, request };
}
