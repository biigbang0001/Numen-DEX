import { createContext, useContext } from "react";

export const unavailable = { swapFeeBps: null, protocolFeeBps: null };
export const FeesContext = createContext(unavailable);

export function useSwapFees() {
  return useContext(FeesContext);
}
