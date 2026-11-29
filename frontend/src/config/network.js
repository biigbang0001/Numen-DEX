import { deployedContracts } from "./deployment";

export const NUMEN_NETWORK = {
  chainId: 32026,
  chainIdHex: "0x7d1a",
  chainName: "Numen Network",

  nativeCurrency: {
    name: "Numen",
    symbol: "NUMN",
    decimals: 18,
  },

  rpcUrls: [
    "https://rpc.numen-network.org",
  ],

  blockExplorerUrls: [
    "https://explorer.numen-network.org",
  ],
};

export const CONTRACT_ADDRESSES = {
  FACTORY: deployedContracts.NumenDEXFactory,
  ROUTER: deployedContracts.NumenDEXRouter,
};

export const TOKEN_ADDRESSES = {
  NUMN: "0x0000000000000000000000000000000000000802",
};

export const DEFAULT_TOKEN = {
  address:
    TOKEN_ADDRESSES.NUMN,

  name: "Numen",
  symbol: "NUMN",
  decimals: 18,

  /*
   * NUMN is the native Numen asset,
   * but it is also available through
   * the system ERC-20 address above.
   *
   * NumenDEX swaps use that ERC-20
   * compatible system address.
   */
  isNative: true,
};

export default NUMEN_NETWORK;
