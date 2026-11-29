import { LogoField } from "./AssetLogoEditor";

export default function SimpleTokenStep({ draft, form, review, onChange }) {
  if (review) {
    return (
      <>
        <div className="asset-studio-review-grid simple-token-review">
          <div className="asset-studio-review-row"><span>Token</span><strong>{form.name} ({form.symbol})</strong></div>
          <div className="asset-studio-review-row"><span>Fixed supply</span><strong>{form.initialSupply} {form.symbol}</strong></div>
          <div className="asset-studio-review-row"><span>Recipient and administrator</span><strong>{form.initialRecipient || "Connect your wallet"}</strong></div>
          <div className="asset-studio-review-row"><span>Standard</span><strong>ERC-20 · 18 decimals</strong></div>
        </div>
        {form.dexLogo && (
          <div className="asset-logo-preview">
            <img width="48" height="48" src={form.dexLogo.preview} alt="Selected token logo" />
            <small>Your wallet signs a separate message to publish the logo.</small>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <div className="asset-studio-form-grid">
        <label className="asset-studio-field">
          <span>Token name</span>
          <input value={draft.name} maxLength={80} placeholder="Numen Gold"
            onChange={event => onChange("name", event.target.value)} />
        </label>
        <label className="asset-studio-field">
          <span>Symbol</span>
          <input value={draft.symbol} maxLength={16} placeholder="NGLD" spellCheck={false}
            onChange={event => onChange("symbol", event.target.value.toUpperCase())} />
        </label>
        <label className="asset-studio-field asset-studio-field-full">
          <span>Total supply</span>
          <input value={draft.initialSupply} inputMode="decimal" placeholder="1000000"
            onChange={event => onChange("initialSupply", event.target.value)} />
        </label>
      </div>
      <details className="asset-studio-optional-logo">
        <summary>Token logo (optional)</summary>
        <LogoField logo={draft.dexLogo} onChange={logo => onChange("dexLogo", logo)} />
      </details>
    </>
  );
}
