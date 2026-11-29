import { createContext, useContext, useEffect, useState } from "react";
import { getLogoCatalog, assetLogoUrl } from "../../services/api";
import { isOfficialTokenLogo, getLocalTokenLogo } from "../../config/tokenLogos";
import { artworkFrame } from "../../services/logoArtwork";
import { LOGO_SIZE } from "../../../../config/assetLogo.mjs";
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

function getPublishedLogoTransform(image) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LOGO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "none";
  ctx.drawImage(image, 0, 0, LOGO_SIZE, LOGO_SIZE);
  let pixels;
  try { pixels = ctx.getImageData(0, 0, LOGO_SIZE, LOGO_SIZE).data; }
  catch { return "none"; }
  const frame = artworkFrame(pixels, LOGO_SIZE);
  if (!frame) return null;
  if (frame.scale === 1 && frame.x === 0 && frame.y === 0) return "none";
  const x = 100 * frame.x / LOGO_SIZE;
  const y = 100 * frame.y / LOGO_SIZE;
  return `translate(${x}%, ${y}%) scale(${frame.scale})`;
}

export function AssetLogo({ token, address = token?.address, symbol = token?.symbol }) {
  const versions = useContext(Catalog);
  const version = versions[String(address || "").toLowerCase()];
  const src = version ? assetLogoUrl(address, version) : token?.logoURI || (isOfficialTokenLogo(address) ? getLocalTokenLogo(address) : "");
  const [failed, setFailed] = useState("");
  const [framing, setFraming] = useState(null);
  if (!src || failed === src) return String(symbol || "?").trim().charAt(0).toUpperCase() || "?";

  function fitPublishedLogo(event) {
    const transform = getPublishedLogoTransform(event.currentTarget);
    if (transform === null) setFailed(src);
    else if (transform !== "none") setFraming({ src, transform });
  }

  return <img key={src} className="dex-asset-logo" src={src} alt="" loading="lazy" crossOrigin={version ? "anonymous" : undefined}
    style={framing?.src === src ? { transform: framing.transform } : undefined}
    onLoad={version ? fitPublishedLogo : undefined} onError={() => setFailed(src)} />;
}
