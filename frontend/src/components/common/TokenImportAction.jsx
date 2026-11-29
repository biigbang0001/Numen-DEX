import "./TokenImportAction.css";

export default function TokenImportAction({ token, walletImport, account, isNumenNetwork, connecting, onConnect, onSwitchNetwork, className }) {
  const { wallet, feedback, request } = walletImport;
  const message = feedback?.address === token.address.toLowerCase() && feedback.account === account?.toLowerCase() && isNumenNetwork
    ? feedback.message : "";
  let label = wallet === "MetaMask" ? "Add to MetaMask" : "Add to wallet";
  let onClick = () => request(token, account);
  if (!account) {
    label = "Connect wallet to import";
    onClick = onConnect;
  } else if (!isNumenNetwork) {
    label = "Switch to Numen to import";
    onClick = onSwitchNetwork;
  }
  return (
    <div className="token-import-action">
      <button type="button" className={className} onClick={onClick} disabled={connecting || feedback?.pending}>{label}</button>
      <span role="status">{message}</span>
    </div>
  );
}
