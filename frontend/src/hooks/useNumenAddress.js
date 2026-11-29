import { useEffect, useState } from "react";
import { evmToNumenAddress } from "../utils/numenAddress";

export default function useNumenAddress(account) {
  const [resolved, setResolved] = useState(null);
  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    evmToNumenAddress(account, controller.signal)
      .then((address) => {
        if (!controller.signal.aborted) setResolved({ account, address });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResolved(null);
      });
    return () => controller.abort();
  }, [account]);
  return resolved && resolved.account === account ? resolved.address : "";
}
