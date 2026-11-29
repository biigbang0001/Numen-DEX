const field = (id) => document.getElementById(id);
let signing = false;
let state;
async function refresh(prepare = false) {
  const response = prepare ? await fetch("/prepare", { method: "POST" }) : await fetch("/state");
  const current = await response.json();
  if (!response.ok) throw new Error(current.error || "RPC unavailable");
  state = current;
  field("account").textContent = current.operator;
  field("progress").textContent = current.completed + " / " + current.total + " contrats confirmés";
  field("info").textContent = current.tx ? current.name + " · coût estimé " + current.estimatedCost +
    " NUMN. Adresse prévue du contrat " + current.address : current.message;
  field("sign").textContent = current.needsFunding ? "En attente de NUMN" :
    current.activationError ? "Réessayer la publication" : "Signer avec MetaMask";
  field("sign").disabled = signing || (!current.tx && !current.activationError);
  field("sign").hidden = Boolean(current.done);
}
async function check() {
  try { await refresh(); } catch (e) { field("sign").disabled = true; field("message").textContent = e.message; }
}
field("sign").onclick = async () => {
  signing = true; field("sign").disabled = true; field("message").textContent = "";
  try {
    if (state?.activationError) {
      const response = await fetch("/retry-activation", { method: "POST" });
      if (!response.ok) throw new Error((await response.json()).error);
      return;
    }
    const wallet = window.ethereum;
    if (!wallet) throw new Error("Ouvre cette page dans le navigateur où ton portefeuille EVM est installé.");
    const accounts = await wallet.request({ method: "eth_requestAccounts" });
    if (!accounts.some((address) => address.toLowerCase() === state.operator.toLowerCase())) {
      throw new Error("Dans MetaMask, autorise le compte d’administration affiché sur cette page.");
    }
    if (Number(await wallet.request({ method: "eth_chainId" })) !== state.chainId) {
      try {
        await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x7d1a" }] });
      } catch (error) {
        if (Number(error.code) !== 4902) throw error;
        await wallet.request({ method: "wallet_addEthereumChain", params: [{ chainId: "0x7d1a", chainName: "Numen Network",
          nativeCurrency: { name: "Numen", symbol: "NUMN", decimals: 18 }, rpcUrls: ["https://rpc.numen-network.org"],
          blockExplorerUrls: ["https://explorer.numen-network.org"] }] });
        if (Number(await wallet.request({ method: "eth_chainId" })) !== state.chainId) {
          await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x7d1a" }] });
        }
      }
    }
    if (Number(await wallet.request({ method: "eth_chainId" })) !== state.chainId) throw new Error("Sélectionne Numen Mainnet.");
    await refresh(true);
    if (!state.tx) return;
    if (Number(await wallet.request({ method: "eth_chainId" })) !== state.chainId) throw new Error("Sélectionne Numen Mainnet.");
    const name = state.name;
    const hash = await wallet.request({ method: "eth_sendTransaction", params: [state.tx] });
    localStorage.setItem("numen-dex-deployment-receipt", JSON.stringify({ name, hash }));
    await recordReceipt();
    field("message").textContent = "Transaction envoyée " + hash;
  } catch (e) { field("message").textContent = e.message; }
  finally { signing = false; await check(); }
};
async function recordReceipt() {
  const body = localStorage.getItem("numen-dex-deployment-receipt");
  if (!body) return;
  const response = await fetch("/submitted", { method: "POST", headers: { "Content-Type": "application/json" }, body });
  if (!response.ok) throw new Error((await response.json()).error);
  localStorage.removeItem("numen-dex-deployment-receipt");
}
(async function poll() {
  if (!signing && !state?.done) {
    try { await recordReceipt(); } catch (error) { field("message").textContent = error.message; }
    await check();
  }
  setTimeout(poll, 7000);
})();
