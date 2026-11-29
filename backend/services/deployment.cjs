const fs = require("node:fs");
const path = require("node:path");

module.exports = async function readDeployment() {
  const { validateDeployment } = await import("../../config/deployment.mjs");
  const file = process.env.DEPLOYMENT_FILE || path.resolve(__dirname, "../../frontend/public/deployment.json");
  return validateDeployment(JSON.parse(fs.readFileSync(file, "utf8")));
};
