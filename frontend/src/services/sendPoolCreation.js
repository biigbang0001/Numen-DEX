export default async function sendPoolCreation(factory, tokens, account, provider) {
  // Creating a pair deploys bytecode. Its gas estimate includes Numen's storage costs.
  const [estimatedGas, block] = await Promise.all([
    factory.createPair.estimateGas(...tokens, { from: account }),
    provider.getBlock("latest"),
  ]);
  if (!block || estimatedGas <= 0n || estimatedGas > block.gasLimit) {
    throw new Error("Numen could not provide a usable gas estimate for this pool.");
  }
  const buffered = (estimatedGas * 115n + 99n) / 100n;
  const gasLimit = buffered < block.gasLimit ? buffered : block.gasLimit;
  return factory.createPair(...tokens, { gasLimit });
}
