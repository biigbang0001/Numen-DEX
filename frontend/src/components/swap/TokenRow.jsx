import { AssetLogo } from "../common/AssetLogo";
import NumenLogo from "../common/NumenLogo";
import TokenHolding from "../common/TokenHolding";
import {
  TOKEN_ADDRESSES,
} from "../../config/network";

function TokenRow({
  token,
  onSelect,
  disabled = false,
  rawBalance,
  showBalance,
}) {
  if (!token) {
    return null;
  }

  const isNumen =
    token.address?.toLowerCase() ===
    TOKEN_ADDRESSES.NUMN.toLowerCase();

  const handleClick = () => {
    if (disabled) {
      return;
    }

    onSelect?.(token);
  };

  return (
    <button
      type="button"
      data-token-address={token.address.toLowerCase()}
      className={`token-row ${
        disabled
          ? "token-row-disabled"
          : ""
      }`}
      onClick={handleClick}
      disabled={disabled}
    >
      <div className="token-row-left">
        {isNumen ? (
          <NumenLogo
            size={40}
            alt="NUMN"
          />
        ) : (
          <span className="token-row-placeholder"><AssetLogo token={token} /></span>
        )}

        <div className="token-row-details">
          <div className="token-row-symbol">
            {token.symbol}
          </div>

          <div className="token-row-name" title={token.address}>
            {token.name}
          </div>
        </div>
      </div>

      <span className="token-row-end">
        {showBalance && <TokenHolding token={token} raw={rawBalance} />}
        {disabled && <span className="token-row-selected">Selected</span>}
      </span>
    </button>
  );
}

export default TokenRow;