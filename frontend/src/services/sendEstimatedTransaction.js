export default async function sendEstimatedTransaction(method, args, signer) {
  const account = await signer.getAddress();
  const [estimatedGas, block] = await Promise.all([
    method.estimateGas(...args, { from: account }),
    signer.provider.getBlock("latest"),
  ]);
  if (!block || estimatedGas <= 0n || estimatedGas > block.gasLimit) {
    throw new Error("Numen could not provide a usable gas estimate for this transaction.");
  }
  const buffered = (estimatedGas * 115n + 99n) / 100n;
  const gasLimit = buffered < block.gasLimit ? buffered : block.gasLimit;
  return method(...args, { gasLimit });
}
