import { useRef, useState } from "react";
import { isAddress } from "ethers";
import { prepareLogo, publishLogo } from "../../services/assetLogo";
import { AssetLogo } from "../common/AssetLogo";

export function LogoField({ logo, onChange }) {
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const generation = useRef(0);
  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const request = ++generation.current;
    event.target.value = "";
    setReading(true); setError("");
    try {
      const next = await prepareLogo(file);
      if (request === generation.current) onChange(next);
    } catch (e) {
      if (request === generation.current) setError(e.message || "Could not read this image.");
    } finally {
      if (request === generation.current) setReading(false);
    }
  }
  return <div className="asset-logo-field">
    <label className="asset-studio-field"><span>DEX logo</span>
      <span className="asset-logo-picker">
        <span>{logo ? "Change image" : "Choose image"}</span>
        {logo && <small>{logo.name}</small>}
        <input type="file" aria-label="DEX logo file" accept="image/png,image/jpeg,image/webp" onChange={choose} />
      </span>
      <small>PNG, JPEG or WebP, up to 5 MB. Use a square image for the clearest result.</small>
    </label>
    {reading && <span role="status">Reading image…</span>}
    {logo && <div className="asset-logo-preview"><img src={logo.preview} alt="Selected logo preview" />
      <button type="button" className="asset-studio-secondary-button" onClick={() => { generation.current++; onChange(null); setReading(false); }}>Clear selection</button></div>}
    {error && <p className="asset-studio-message error" role="alert">{error}</p>}
  </div>;
}

export function AssetLogoEditor({ initialAddress = "", initialLogo = null, account, isNumenNetwork, onConnect, onSwitchNetwork, onClose }) {
  const [address, setAddress] = useState(initialAddress);
  const [logo, setLogo] = useState(initialLogo);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault(); setError(""); setStatus("");
    if (!account) { onConnect?.(); return; }
    if (!isNumenNetwork) { onSwitchNetwork?.(); return; }
    if (!isAddress(address.trim()) || !logo || busy) return;
    setBusy(true);
    try { await publishLogo(address.trim(), account, logo); setStatus("Logo published on Numen DEX."); setLogo(null); }
    catch (e) { setError(e.shortMessage || e.message || "Could not publish the logo."); }
    finally { setBusy(false); }
  }
  return <form className="asset-studio-main-card asset-logo-editor" onSubmit={save}>
    <div className="asset-studio-section-heading"><h2>Manage asset logo</h2>
      <p>Update the logo shown on Numen DEX for a token or NFT collection. Your wallet signs a message with no network fee.</p></div>
    <fieldset disabled={busy}>
      <label className="asset-studio-field"><span>Asset contract address</span>
        <input value={address} onChange={e => { setAddress(e.target.value); setStatus(""); setError(""); }} placeholder="0x…" spellCheck="false" /></label>
      {isAddress(address.trim()) && <div className="asset-logo-current"><span className="asset-logo-sample"><AssetLogo address={address.trim()} /></span><small>Current DEX logo</small></div>}
      <LogoField logo={logo} onChange={value => {setLogo(value); setStatus(""); setError("");}} />
    </fieldset>
    {error && <p className="asset-studio-message error" role="alert">{error}</p>}
    {status && <p className="asset-studio-message" role="status">{status}</p>}
    <div className="asset-studio-navigation"><button type="button" className="asset-studio-secondary-button" disabled={busy} onClick={onClose}>Back to creation</button>
      <button type="submit" className="asset-studio-primary-button" disabled={busy || Boolean(account && isNumenNetwork && (!logo || !isAddress(address.trim())))}>
        {!account ? "Connect wallet" : !isNumenNetwork ? "Switch to Numen" : busy ? "Publishing…" : "Publish logo"}
      </button></div>
  </form>;
}
