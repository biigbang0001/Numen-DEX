import { deployedContracts } from "./deployment";

export const ASSET_PROTOCOL_ADDRESSES = {
  ASSET_REGISTRY: deployedContracts.NumenAssetRegistry,
  OBJECT_REGISTRY: deployedContracts.NumenObjectRegistry,
  METADATA_REGISTRY: deployedContracts.NumenMetadataRegistry,
  OBJECT_BINDING: deployedContracts.NumenObjectBinding,
  ATTESTATION_REGISTRY: deployedContracts.NumenAttestationRegistry,
  DOCUMENT_REGISTRY: deployedContracts.NumenDocumentRegistry,
  PROVENANCE_REGISTRY: deployedContracts.NumenProvenanceRegistry,
  FUNGIBLE_FACTORY: deployedContracts.NumenFungibleFactory,
  ERC721_FACTORY: deployedContracts.NumenERC721Factory,
  ERC1155_FACTORY: deployedContracts.NumenERC1155Factory,
};

export const ASSET_PROTOCOL = {
  addresses: ASSET_PROTOCOL_ADDRESSES,

  assetRegistry:
    ASSET_PROTOCOL_ADDRESSES.ASSET_REGISTRY,

  objectRegistry:
    ASSET_PROTOCOL_ADDRESSES.OBJECT_REGISTRY,

  metadataRegistry:
    ASSET_PROTOCOL_ADDRESSES.METADATA_REGISTRY,

  objectBinding:
    ASSET_PROTOCOL_ADDRESSES.OBJECT_BINDING,

  attestationRegistry:
    ASSET_PROTOCOL_ADDRESSES.ATTESTATION_REGISTRY,

  documentRegistry:
    ASSET_PROTOCOL_ADDRESSES.DOCUMENT_REGISTRY,

  provenanceRegistry:
    ASSET_PROTOCOL_ADDRESSES.PROVENANCE_REGISTRY,

  factories: {
    fungible:
      ASSET_PROTOCOL_ADDRESSES.FUNGIBLE_FACTORY,

    erc721:
      ASSET_PROTOCOL_ADDRESSES.ERC721_FACTORY,

    erc1155:
      ASSET_PROTOCOL_ADDRESSES.ERC1155_FACTORY,
  },
};

export default ASSET_PROTOCOL;