export const LOGO_SIZE = 72;
export const logoTypes = {
  AssetLogo: [
    { name: "asset", type: "address" },
    { name: "imageHash", type: "bytes32" },
    { name: "version", type: "uint32" },
    { name: "deadline", type: "uint64" },
  ],
};

export function logoDomain(chainId, verifyingContract) {
  return { name: "Numen DEX asset logos", version: "1", chainId, verifyingContract };
}
