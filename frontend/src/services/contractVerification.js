const API = "https://sourcify.dev/server/v2";
const PAGE_SIZE = 200;

export function sourcifyUrl(chainId, address) {
  return `https://repo.sourcify.dev/${chainId}/${address}`;
}

function readMatch(record, chainId, address) {
  const valid = value => value === null || value === "exact_match" || value === "match";
  if (String(record?.chainId) !== String(chainId) || record.address?.toLowerCase() !== address ||
      !valid(record.runtimeMatch) || !valid(record.creationMatch)) return null;
  return { runtime: record.runtimeMatch, creation: record.creationMatch };
}

export async function getContractMatches(chainId, addresses, signal) {
  const wanted = new Set(addresses.map(address => address.toLowerCase()));
  const matches = {};
  const options = { signal, credentials: "omit", referrerPolicy: "no-referrer" };
  const response = await fetch(`${API}/contracts/${chainId}?limit=${PAGE_SIZE}`, options);
  if (!response.ok) throw new Error("Sourcify is unavailable.");
  const { results } = await response.json();
  if (!Array.isArray(results)) throw new Error("Invalid Sourcify response.");
  for (const record of results) {
    const address = record?.address?.toLowerCase();
    if (wanted.has(address)) {
      const match = readMatch(record, chainId, address);
      if (match) {
        matches[address] = match;
        wanted.delete(address);
      }
    }
  }

  // The chain list is paginated. An older entry may still be verified.
  async function lookup(address) {
    try {
      const detail = await fetch(`${API}/contract/${chainId}/${address}`, options);
      if (!detail.ok && detail.status !== 404) throw new Error("Sourcify is unavailable.");
      matches[address] = readMatch(await detail.json(), chainId, address);
    } catch (error) {
      if (signal?.aborted) throw error;
      matches[address] = null;
    }
  }
  const remaining = [...wanted];
  for (let i = 0; i < remaining.length; i += 4) {
    await Promise.all(remaining.slice(i, i + 4).map(lookup));
  }
  return matches;
}
