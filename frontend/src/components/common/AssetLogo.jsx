import { createContext, useContext, useEffect, useState } from "react";
import { getLogoCatalog, assetLogoUrl } from "../../services/api";
import { isOfficialTokenLogo, getLocalTokenLogo } from "../../config/tokenLogos";
import "./TokenLogo.css";

const Catalog = createContext({});

export function AssetLogoProvider({ children }) {
  const [versions, setVersions] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    function merge(data) {
      if (controller.signal.aborted) return;
      setVersions(current => {
        const next = { ...current };
        for (const [address, version] of Object.entries(data)) next[address] = Math.max(next[address] || 0, version);
        return next;
      });
    }
    const refresh = () => getLogoCatalog(controller.signal).then(merge).catch(() => {});
    const published = ({ detail }) => merge({ [detail.address]: detail.version });
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("numendex:logo", published);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("numendex:logo", published);
    };
  }, []);
  return <Catalog.Provider value={versions}>{children}</Catalog.Provider>;
}

export function AssetLogo({ token, address = token?.address, symbol = token?.symbol }) {
  const versions = useContext(Catalog);
  const version = versions[String(address || "").toLowerCase()];
  const src = version ? assetLogoUrl(address, version) : token?.logoURI || (isOfficialTokenLogo(address) ? getLocalTokenLogo(address) : "");
  const [failed, setFailed] = useState("");
  if (!src || failed === src) return String(symbol || "?").trim().charAt(0).toUpperCase() || "?";
  return <img className="dex-asset-logo" src={src} alt="" loading="lazy" onError={() => setFailed(src)} />;
}
