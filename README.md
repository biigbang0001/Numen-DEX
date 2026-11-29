# Numen DEX

Independent exchange and Asset Studio on Numen mainnet for [numen-dex.nitopool.online](https://numen-dex.nitopool.online). The upstream MIT license is included.

## Contracts and signing

Swaps charge 0.30% per pool. When protocol fees are enabled, the pool allocates the protocol share on the next liquidity mint or burn. Users sign their own transactions on Numen.

Install with `npm ci`, `npm --prefix frontend ci` and `npm --prefix backend ci`. Run `npm test` for local contract tests, `npx hardhat deploy --network hardhat` to rehearse all twelve deployments and `npm --prefix frontend run build` to build the site.

## Serving the exchange

The frontend loads `/deployment.json` at startup. The API reads the same document through `DEPLOYMENT_FILE`. An empty contract map serves the prelaunch state. For local development, put the verified manifest in `frontend/public/deployment.json`, configure the root `.env` using `.env.example`, and run `npm --prefix backend start` and `npm --prefix frontend run dev`.
