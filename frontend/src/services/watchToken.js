import { BrowserProvider, Contract, getAddress } from "ethers";

const TOKEN_METADATA = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];

async function checkWallet(provider, account, chainId) {
  const [network, accounts] = await Promise.all([
    provider.request({ method: "eth_chainId" }),
    provider.request({ method: "eth_accounts" }),
  ]);
  if (Number(network) !== chainId) throw new Error("Switch to Numen Network to add this token.");
  if (!account || accounts[0]?.toLowerCase() !== account.toLowerCase()) {
    throw new Error("The connected account changed. Select your account and try again.");
  }
}

export async function watchToken(provider, token, account, chainId, signal) {
  if (!provider?.request) throw new Error("Open the DEX in a browser with a wallet to add this token.");
  const address = getAddress(token.address);
  await checkWallet(provider, account, chainId);
  signal?.throwIfAborted();

  // New tokens have confirmed factory metadata. For existing tokens, read the contract on demand.
  let { symbol, decimals } = token;
  if (symbol == null || decimals == null) {
    const contract = new Contract(address, TOKEN_METADATA, new BrowserProvider(provider));
    const metadata = await Promise.all([contract.symbol(), contract.decimals()]);
    symbol = metadata[0];
    decimals = Number(metadata[1]);
    await checkWallet(provider, account, chainId);
    signal?.throwIfAborted();
  }
  const options = { address, symbol, decimals };
  if (token.image) options.image = new URL(token.image, globalThis.location?.href).href;
  return provider.request({ method: "wallet_watchAsset", params: { type: "ERC20", options } });
}
