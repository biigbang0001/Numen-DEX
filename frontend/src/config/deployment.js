import { validateDeployment } from "../../../config/deployment.mjs";

export let deployedContracts;
export async function loadDeployment() {
  const response = await fetch("/deployment.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load the Numen DEX deployment.");
  const deployment = validateDeployment(await response.json());
  deployedContracts = deployment?.contracts;
  return deployment;
}
