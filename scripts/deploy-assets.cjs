// Asset Studio and the exchange share a single, resumable deployment plan.
const hre = require("hardhat");
hre.run("deploy", { tags: "NumenDEX" }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
