const project = require("../config/project.json");

module.exports = async function ({ deployments, ethers, getNamedAccounts, network }) {
  const { deployer } = await getNamedAccounts();
  const isLocal = network.name === "hardhat" || network.name === "localhost";
  const chain = await ethers.provider.getNetwork();
  if (!isLocal && (chain.chainId !== BigInt(project.chainId) || deployer?.toLowerCase() !== project.operator.toLowerCase())) {
    throw new Error("Select the Numen DEX operator on Numen mainnet.");
  }
  const admin = isLocal ? deployer : project.operator;
  const addresses = {};
  for (const [name, dependencies] of Object.entries(project.contracts)) {
    const args = dependencies.map((dependency) => dependency === "$admin" ? admin : addresses[dependency]);
    const result = await deployments.deploy(name, { from: deployer, args, log: true });
    addresses[name] = result.address;
  }
  const factory = await ethers.getContractAt("NumenDEXFactory", addresses.NumenDEXFactory);
  const router = await ethers.getContractAt("NumenDEXRouter", addresses.NumenDEXRouter);
  const recipient = ethers.getAddress(project.operator);
  if (await factory.feeToSetter() !== ethers.getAddress(admin) ||
      await factory.PROTOCOL_FEE_RECIPIENT() !== recipient || await factory.feeTo() !== recipient ||
      await router.factory() !== addresses.NumenDEXFactory) {
    throw new Error("Unexpected Numen DEX configuration.");
  }
};
module.exports.tags = ["Core", "Assets", "NumenDEX"];
