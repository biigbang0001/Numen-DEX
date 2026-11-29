import { createContext, useContext } from "react";
import { assetLogoUrl } from "../services/api";

export const AssetLogoCatalog = createContext({});

export default function usePublishedLogo(address) {
  const versions = useContext(AssetLogoCatalog);
  const version = versions[String(address || "").toLowerCase()];
  return version ? assetLogoUrl(address, version) : undefined;
}
