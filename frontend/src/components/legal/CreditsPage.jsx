import license from "../../../../LICENSE?raw";
import licenseUrl from "../../../../LICENSE?url&no-inline";
import LINKS from "../../config/links";
import "./LegalPage.css";

const [licenseTitle, ...paragraphs] = license.trim().split(/\r?\n\s*\r?\n/);

export default function CreditsPage({ onBack }) {
  return (
    <div className="legal-page">
      <div className="legal-page-glow" aria-hidden="true" />
      <article className="legal-document">
        <button className="legal-back-button" type="button" onClick={onBack}>← Back to Numen DEX</button>
        <header className="legal-header">
          <h1>Credits &amp; licenses</h1>
          <p>Nitopool operates this independent exchange on Numen Network.</p>
        </header>
        <section>
          <h2>Project credits</h2>
          <p>Numen Network published the original NumenDEX software under the MIT License. Nitopool maintains this community edition.</p>
          <div className="document-links">
            <a href={LINKS.upstreamDex} target="_blank" rel="noreferrer">Original NumenDEX project</a>
            <a href={LINKS.dexSource} target="_blank" rel="noreferrer">Nitopool DEX source code</a>
          </div>
        </section>
        <section>
          <h2>{licenseTitle}</h2>
          {paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          <div className="document-links">
            <a href={licenseUrl} download="LICENSE.txt">Download the MIT License</a>
            {import.meta.env.PROD && <a href="/THIRD-PARTY-LICENSES.txt">Frontend dependency licenses</a>}
          </div>
        </section>
      </article>
    </div>
  );
}
