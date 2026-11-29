import { publishLogo } from "../services/assetLogo";
import { useRef, useState } from "react";
import { ethers } from "ethers";
import { createAssetContract } from "../services/assetFactory";
import { bindAssetObject, createAssetProperties, getAssetRecord, registerAssetObject } from "../services/assetProtocol";
import { NUMEN_NETWORK } from "../config/network";

export default function useAssetCreation() {
  const [creating, setCreating] = useState(false);
  const [creationStage, setCreationStage] = useState("");
  const [creationError, setCreationError] = useState("");
  const [creationResult, setCreationResult] = useState(null);
  const submitting = useRef(false);

  const resetCreation = () => { setCreating(false); setCreationStage(""); setCreationError(""); setCreationResult(null); };

  const create = async ({ form, account }) => {
    if (submitting.current) return null;
    submitting.current = true;
    setCreating(true); setCreationError(""); setCreationResult(null);
    const warnings = [];
    try {
      setCreationStage("Creating asset contract and Registry record...");
      const base = await createAssetContract({ form, account });
      let properties = [];
      let object = null;
      let binding = null;
      let registryRecord = null;

      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        if ((await provider.getNetwork()).chainId !== BigInt(NUMEN_NETWORK.chainId)) {
          throw new Error("Switch back to Numen Network to view this asset.");
        }
        const registerObject = form.physicalEnabled && form.modelEnabled;
        if (form.properties?.length || registerObject) {
          const signer = await provider.getSigner(base.creator);
          const isAdmin = base.creator === base.admin;
          if (form.properties?.length) {
            if (isAdmin) {
              properties = await createAssetProperties({ signer, assetId: base.assetId, properties: form.properties, onProgress: setCreationStage });
            } else warnings.push("The selected asset controller must sign to add custom properties.");
          }

          if (registerObject) {
            setCreationStage("Registering Numen Object record...");
            object = await registerAssetObject({ signer, account: base.creator, admin: base.admin, form });
            if (object && form.objectBindingEnabled) {
              if (isAdmin) {
                setCreationStage("Binding Asset ID to Object ID...");
                binding = await bindAssetObject({ signer, assetId: base.assetId, objectId: object.objectId, linkType: 1 });
              } else warnings.push("The selected asset controller must sign to bind the Object record.");
            }
          }
        }
        setCreationStage("Reading Registry record...");
        registryRecord = await getAssetRecord({ provider, assetId: base.assetId });
      } catch (error) {
        warnings.push("Asset created. Follow-up registry operation failed. " + (error.shortMessage || error.message));
      }

      let logoVersion = null;
      if (form.dexLogo) {
        setCreationStage("Publishing DEX logo. Confirm the message in your wallet.");
        try {
          logoVersion = await publishLogo(base.assetAddress, account, form.dexLogo, true);
        } catch (e) {
          warnings.push("Asset created. Use Manage logo to retry publication. " + (e.shortMessage || e.message));
        }
      }
      const result = { ...base, properties, object, binding, registryRecord, logoVersion, warnings };
      setCreationResult(result); setCreationStage("Asset created successfully.");
      return result;
    } catch (error) {
      const message = error?.shortMessage || error?.reason || error?.message || "Asset creation failed.";
      setCreationError(message); setCreationStage(""); throw error;
    } finally { submitting.current = false; setCreating(false); }
  };

  return { creating, creationStage, creationError, creationResult, create, resetCreation };
}
