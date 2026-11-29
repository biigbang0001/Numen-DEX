import { MaxUint256, parseUnits } from "ethers";

export function simpleTokenForm({ name, symbol, initialSupply, dexLogo }, account) {
  return {
    assetClass: "fungible", name: name.trim(), symbol: symbol.trim().toUpperCase(),
    initialSupply: initialSupply.trim(), dexLogo, decimals: 18, supplyModel: "fixed",
    representation: 1, initialRecipient: account, adminAddress: account, metadataAuthority: account,
  };
}

export function validateSimpleToken(form) {
  if (!form.name) return "Enter a token name.";
  if (!form.symbol) return "Enter a symbol for your token.";
  if (!form.initialSupply) return "Enter how many tokens to create.";
  try {
    const amount = parseUnits(form.initialSupply, form.decimals);
    if (amount > MaxUint256) return "The token supply exceeds the contract limit.";
    if (amount > 0n) return "";
  } catch {
    // The factory accepts plain decimal amounts with up to 18 decimal places.
  }
  return "Enter a positive supply with up to 18 decimal places, such as 1000000 or 2.5.";
}
