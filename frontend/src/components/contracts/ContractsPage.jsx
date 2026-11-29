import { useEffect, useMemo, useState } from "react";
import { deployedContracts } from "../../config/deployment";
import { NUMEN_NETWORK } from "../../config/network";
import { getPools } from "../../services/api";
import { getContractMatches, sourcifyUrl } from "../../services/contractVerification";
import { getNumenAccountExplorerUrl } from "../../utils/numenAddress";
import "../legal/LegalPage.css";
import "./ContractsPage.css";

const exchangeNames = {
  NumenDEXRouter: "Swap router",
  NumenDEXFactory: "Pool factory",
};
const studioNames = {
  NumenFungibleFactory: "ERC-20 token factory",
  NumenERC721Factory: "ERC-721 NFT factory",
  NumenERC1155Factory: "ERC-1155 multi-token factory",
  NumenAssetRegistry: "Asset registry",
  NumenObjectRegistry: "Object registry",
  NumenMetadataRegistry: "Metadata registry",
  NumenObjectBinding: "Object binding",
  NumenAttestationRegistry: "Attestation registry",
  NumenDocumentRegistry: "Document registry",
  NumenProvenanceRegistry: "Provenance registry",
};
const exchange = Object.entries(exchangeNames).map(([id, name]) => ({ name, address: deployedContracts[id] }));
const studio = Object.entries(deployedContracts)
  .filter(([id]) => !Object.hasOwn(exchangeNames, id))
  .map(([id, address]) => ({ name: studioNames[id] || id, address }));
const protocol = [...exchange, ...studio];
const POOLS_PER_PAGE = 10;

function matchText(result, field) {
  if (result === undefined) return "Checking…";
  if (result === null) return "Unavailable";
  return { exact_match: "Exact match", match: "Match" }[result[field]] || "Unverified";
}

function ContractList({ rows, matches }) {
  return (
    <ul className="contract-list">
      {rows.map(({ address, name }) => {
        const match = matches[address.toLowerCase()];
        return (
          <li key={address}>
            <div className="contract-identity">
              <strong>{name}</strong>
              <a href={getNumenAccountExplorerUrl(address)} target="_blank" rel="noreferrer"
                aria-label={`View ${name} at ${address} in Numen Explorer`}><code>{address}</code></a>
            </div>
            <dl className="contract-matches">
              {["runtime", "creation"].map(field => (
                <div key={field}>
                  <dt>{field === "runtime" ? "Runtime" : "Creation"}</dt>
                  <dd className={match?.[field] ? "contract-matched" : undefined}>{matchText(match, field)}</dd>
                </div>
              ))}
            </dl>
            <a className="contract-source" href={sourcifyUrl(NUMEN_NETWORK.chainId, address)}
              target="_blank" rel="noreferrer" aria-label={`View ${name} on Sourcify`}>Sourcify <span aria-hidden="true">↗</span></a>
          </li>
        );
      })}
    </ul>
  );
}

export default function ContractsPage({ onBack }) {
  const [pools, setPools] = useState(null);
  const [poolError, setPoolError] = useState(false);
  const [page, setPage] = useState(0);
  const [matches, setMatches] = useState({});
  const visiblePools = useMemo(() => pools?.slice(page * POOLS_PER_PAGE, (page + 1) * POOLS_PER_PAGE) || [], [pools, page]);
  const addresses = useMemo(() => [...protocol, ...visiblePools].map(row => row.address), [visiblePools]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    getPools(signal).then(rows => {
      if (!controller.signal.aborted) setPools(rows.filter(pool => /^0x[\da-f]{40}$/i.test(pool.pairAddress))
        .map(pool => ({ name: pool.poolName || "Liquidity pool", address: pool.pairAddress })));
    }).catch(() => { if (!controller.signal.aborted) setPoolError(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    getContractMatches(NUMEN_NETWORK.chainId, addresses, signal)
      .catch(() => Object.fromEntries(addresses.map(address => [address.toLowerCase(), null])))
      .then(result => { if (!controller.signal.aborted) setMatches(result); });
    return () => controller.abort();
  }, [addresses]);

  return (
    <div className="legal-page">
      <div className="legal-page-glow" aria-hidden="true" />
      <article className="legal-document contract-document">
        <button className="legal-back-button" type="button" onClick={onBack}>← Back to Numen DEX</button>
        <header className="legal-header">
          <h1>Smart contracts</h1>
          <p>Check the swap router address when your wallet asks you to approve token spending.</p>
          <div className="document-links">
            <span>Numen Mainnet · Chain ID {NUMEN_NETWORK.chainId}</span>
            <a href="/deployment.json">Deployment manifest</a>
          </div>
        </header>
        <section>
          <h2>Exchange</h2>
          <p>Open an address in Numen Explorer. Sourcify compares the published source with the code running on-chain and the code used at creation.</p>
          <ContractList rows={exchange} matches={matches} />
        </section>
        <section>
          <h2>Asset Studio</h2>
          <ContractList rows={studio} matches={matches} />
        </section>
        <section>
          <h2>Liquidity pools</h2>
          {poolError ? <p role="status">Pool addresses are temporarily unavailable.</p> :
            !pools ? <p role="status">Loading pools…</p> :
            pools.length === 0 ? <p>No pools have been indexed yet.</p> : <ContractList rows={visiblePools} matches={matches} />}
          {pools?.length > POOLS_PER_PAGE && (
            <nav className="contract-pagination" aria-label="Pool pages">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page + 1} of {Math.ceil(pools.length / POOLS_PER_PAGE)}</span>
              <button type="button" disabled={(page + 1) * POOLS_PER_PAGE >= pools.length} onClick={() => setPage(page + 1)}>Next</button>
            </nav>
          )}
        </section>
      </article>
    </div>
  );
}
