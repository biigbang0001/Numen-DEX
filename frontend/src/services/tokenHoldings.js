export function sortByHoldings(tokens, balances) {
  if (!balances) return tokens;
  return [...tokens].sort((a, b) => {
    const left = balances.get(a.address.toLowerCase());
    const right = balances.get(b.address.toLowerCase());
    if (left == null || right == null) return Number(right != null) - Number(left != null);
    const scale = Math.max(a.decimals ?? 18, b.decimals ?? 18);
    const x = left * 10n ** BigInt(scale - (a.decimals ?? 18));
    const y = right * 10n ** BigInt(scale - (b.decimals ?? 18));
    return x > y ? -1 : x < y ? 1 : 0;
  });
}
