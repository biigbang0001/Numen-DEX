# Numen DEX

Nitopool runs this community exchange on Numen Mainnet. Connect MetaMask to Numen (chain ID `32026`) to swap tokens, create a pool, add or remove liquidity, or create tokens and NFTs in Asset Studio. You review and sign each transaction in your own wallet. [Open Numen DEX](https://numen-dex.nitopool.online/).

## Swap fees

Each pool charges 0.30% on the amount swapped. When protocol fees are enabled, the protocol share is included in that rate and amounts to approximately 0.05% of the volume traded. The pool mints that share as liquidity tokens the next time someone adds or removes liquidity. Network gas is charged separately.

## Contracts and source

The public contract directory lists the addresses used by this exchange and their Sourcify verification results. [View contracts](https://numen-dex.nitopool.online/contracts).

This community project builds on Numen Network’s original NumenDEX. [Upstream project](https://github.com/numen-network/numendex) · [Credits](https://numen-dex.nitopool.online/credits) · [MIT license](LICENSE).

## Local development

From the repository root, install dependencies, run the contract tests and build the frontend.

```sh
npm ci
npm --prefix frontend ci
npm --prefix backend ci
npm test
npm --prefix frontend run build
```

## Support

For bug reports and suggestions, contact Nitopool at [help@biigbangapp.dev](mailto:help@biigbangapp.dev).
