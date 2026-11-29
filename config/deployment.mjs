import project from "./project.json" with { type: "json" };

export function validateDeployment(doc) {
  if (doc?.project !== project.id || doc.chainId !== project.chainId ||
      doc.operator?.toLowerCase() !== project.operator.toLowerCase() ||
      !doc.contracts || typeof doc.contracts !== "object" || Array.isArray(doc.contracts)) {
    throw new Error("Unrecognized Numen DEX deployment.");
  }
  if (!Object.keys(doc.contracts).length) return null;
  const addresses = Object.keys(project.contracts).map((name) => doc.contracts[name]);
  if (addresses.some((address) => typeof address !== "string" || !/^0x[0-9a-f]{40}$/i.test(address) || /^0x0{40}$/i.test(address)) ||
      new Set(addresses.map((address) => address.toLowerCase())).size !== addresses.length ||
      !Number.isSafeInteger(doc.startBlock) || doc.startBlock < 0) {
    throw new Error("Incomplete Numen DEX deployment.");
  }
  return doc;
}
