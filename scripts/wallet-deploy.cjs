const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const execFile = require("node:util").promisify(require("node:child_process").execFile);
const { ethers, artifacts } = require("hardhat");
const project = require("../config/project.json");

const root = path.resolve(__dirname, "..");
const sessionFile = path.join(root, "deployments", "wallet-session.json");
const output = path.join(root, "deployments", "verified-mainnet.json");
const port = Number(process.env.NUMEN_DEX_WALLET_PORT || 18476);
const host = "127.0.0.1:" + port;
const rpc = new ethers.JsonRpcProvider(process.env.NUMEN_RPC_URL || "https://rpc.numen-network.org");
const recipes = Object.entries(project.contracts);
const owner = project.operator;
const quantity = ethers.toQuantity;

function save(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(file + ".tmp", file);
}

async function creation(name, args) {
  const artifact = await artifacts.readArtifact(name);
  return (await new ethers.ContractFactory(artifact.abi, artifact.bytecode).getDeployTransaction(...args)).data;
}

function argumentsFor(deps, contracts) {
  return deps.map((dep) => dep === "$admin" ? owner : contracts[dep]);
}

async function estimate() {
  const block = await rpc.getBlock("latest");
  const nonce = await rpc.getTransactionCount(owner, block.number);
  const price = BigInt(await rpc.send("eth_gasPrice", []));
  const projected = {};
  let total = 0n;
  for (const [index, [name, deps]] of recipes.entries()) {
    const data = await creation(name, argumentsFor(deps, projected));
    const gas = BigInt(await rpc.send("eth_estimateGas", [{ from: owner, data }]));
    if (gas > block.gasLimit) throw new Error("Gas estimate exceeds the block limit for " + name);
    projected[name] = ethers.getCreateAddress({ from: owner, nonce: nonce + index });
    console.log(name, gas.toString(), "gas");
    total += gas;
  }
  console.log("All contracts:", ethers.formatEther(total * price), "NUMN at", ethers.formatUnits(price, "gwei"), "Gwei per gas");
}

function openSession() {
  const fresh = { project: project.id, chainId: project.chainId, operator: owner, hashes: {} };
  if (!fs.existsSync(sessionFile)) return fresh;
  const s = JSON.parse(fs.readFileSync(sessionFile, "utf8"));
  if (s.project !== project.id || s.chainId !== project.chainId) throw new Error("Unexpected deployment session.");
  if (s.operator !== owner) {
    if (s.hashes && !Object.keys(s.hashes).length && !s.pending && !s.published) return fresh;
    throw new Error("The existing signed session belongs to another operator.");
  }
  return { project: s.project, chainId: s.chainId, operator: s.operator, hashes: s.hashes || {}, pending: s.pending, published: s.published };
}

// Numen can also advance a mapped account's nonce through a native extrinsic.
// An unrelated confirmed nonce must not force the remaining contract addresses.
async function recoverHash(candidate, latest) {
  let low = candidate.startBlock;
  let high = latest;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (await rpc.getTransactionCount(owner, mid) <= candidate.nonce) low = mid + 1;
    else high = mid;
  }
  const block = await rpc.send("eth_getBlockByNumber", [quantity(low), true]);
  if (!block) throw new Error("The node did not return the block needed for recovery.");
  return { block: low, hash: block.transactions.find((tx) => tx.from.toLowerCase() === owner.toLowerCase() && Number(tx.nonce) === candidate.nonce)?.hash };
}

async function verify(hash, data) {
  const [tx, receipt] = await Promise.all([rpc.getTransaction(hash), rpc.getTransactionReceipt(hash)]);
  if (!tx || !receipt) return null;
  const address = ethers.getCreateAddress({ from: owner, nonce: tx.nonce });
  const matches = tx.from.toLowerCase() === owner.toLowerCase() && tx.chainId === BigInt(project.chainId) &&
    tx.to === null && tx.value === 0n && tx.data === data && receipt.status === 1 && receipt.contractAddress === address;
  if (matches && await rpc.getCode(address, receipt.blockNumber) === "0x") throw new Error("No code at the confirmed deployment address.");
  return { matches, address, block: receipt.blockNumber };
}

async function serve() {
  const session = openSession();
  const verified = new Map();
  let activationError;
  const waiting = (completed, message) => ({ completed, waiting: true, message });
  async function state(prepare = false) {
    const [head, finalized] = await Promise.all([rpc.getBlock("latest"), rpc.getBlock("finalized")]);
    if (!head || !finalized) throw new Error("Could not read Numen finality.");
    const contracts = {};
    let startBlock;
    let lastBlock;
    for (const [index, [name, deps]] of recipes.entries()) {
      const data = await creation(name, argumentsFor(deps, contracts));
      const savedHash = session.hashes[name];
      if (savedHash) {
        const cacheKey = savedHash + ethers.keccak256(data);
        const record = verified.get(cacheKey) || await verify(savedHash, data);
        if (!record) return waiting(index, "Waiting for a confirmed receipt.");
        if (!record.matches) throw new Error("Saved receipt does not match " + name);
        if (record.block <= finalized.number) verified.set(cacheKey, record);
        contracts[name] = record.address;
        startBlock ??= record.block;
        lastBlock = record.block;
        continue;
      }
      const nonce = await rpc.getTransactionCount(owner, head.number);
      let candidate = session.pending;
      if (candidate && (candidate.name !== name || candidate.dataHash !== ethers.keccak256(data))) throw new Error("The pending contract build has changed.");
      if (candidate && (candidate.hash || nonce > candidate.nonce)) {
        let hash = candidate.hash;
        let block;
        if (!hash) ({ hash, block } = await recoverHash(candidate, head.number));
        let record = hash && await verify(hash, data);
        if (candidate.hash && !record && nonce > candidate.nonce) {
          ({ hash, block } = await recoverHash(candidate, head.number));
          record = hash && await verify(hash, data);
        }
        if (record?.matches) {
          session.hashes[name] = hash;
          delete session.pending; save(sessionFile, session);
          return state(prepare);
        }
        // A dropped wallet transaction can be retried at the same nonce without creating two contracts.
        if (hash && !record && nonce === candidate.nonce && finalized.number >= candidate.startBlock + 3 &&
            !(await rpc.getTransaction(hash)) && await rpc.getTransactionCount(owner, "pending") === nonce) {
          delete candidate.hash; save(sessionFile, session);
          return state(prepare);
        }
        if ((hash && !record) || (record?.block ?? block ?? head.number) > finalized.number) {
          return waiting(index, "Waiting for the transaction or network finality.");
        }
        // A finalized different transaction or failed deployment consumed the proposed nonce.
        delete session.pending; save(sessionFile, session);
        candidate = null;
      }
      if (await rpc.getTransactionCount(owner, "pending") > nonce) return waiting(index, "Waiting for this wallet's pending transaction.");
      const tx = { from: owner, chainId: quantity(project.chainId), nonce: quantity(nonce), value: "0x0", data };
      const [price, rawGas, balance] = await Promise.all([
        rpc.send("eth_gasPrice", []), rpc.send("eth_estimateGas", [{ from: owner, data }]), rpc.getBalance(owner, head.number),
      ]);
      const gas = BigInt(rawGas);
      if (gas > head.gasLimit) throw new Error("Gas estimate exceeds the block limit for " + name);
      const limit = (gas * 115n + 99n) / 100n;
      const gasLimit = limit < head.gasLimit ? limit : head.gasLimit;
      const required = gasLimit * BigInt(price);
      if (balance < required) {
        return { completed: index, name, needsFunding: true, message: "Solde de l’opérateur sur Numen : " +
          ethers.formatEther(balance) + " NUMN. Pour signer " + name + ", le solde doit couvrir le plafond de gas de " +
          ethers.formatEther(required) + " NUMN. Alimente l’adresse MetaMask affichée sur le réseau Numen." };
      }
      if (prepare && !candidate) {
        session.pending = { name, nonce, startBlock: head.number, dataHash: ethers.keccak256(data) };
        save(sessionFile, session);
      }
      return { completed: index, name, address: ethers.getCreateAddress({ from: owner, nonce }), estimatedCost: ethers.formatEther(gas * BigInt(price)),
        tx: { ...tx, gas: quantity(gasLimit), gasPrice: price } };
    }
    if (finalized.number < lastBlock) return waiting(recipes.length, "Waiting for Numen finality.");
    const factory = new ethers.Contract(contracts.NumenDEXFactory, ["function feeToSetter() view returns(address)", "function feeTo() view returns(address)", "function PROTOCOL_FEE_RECIPIENT() view returns(address)"], rpc);
    const router = new ethers.Contract(contracts.NumenDEXRouter, ["function factory() view returns(address)"], rpc);
    const [admin, recipient, feeTo, factoryAddress] = await Promise.all([factory.feeToSetter(), factory.PROTOCOL_FEE_RECIPIENT(), factory.feeTo(), router.factory()]);
    if (admin !== owner || recipient !== owner || feeTo !== owner || factoryAddress !== contracts.NumenDEXFactory) throw new Error("Unexpected exchange configuration.");
    const manifest = { project: project.id, chainId: project.chainId, operator: owner, contracts, startBlock, transactions: { ...session.hashes } };
    (await import("../config/deployment.mjs")).validateDeployment(manifest);
    save(output, manifest);
    const publisher = process.env.NUMEN_DEX_PUBLISHER;
    if (publisher) {
      const digest = ethers.id(JSON.stringify(manifest));
      if (session.published !== digest && !activationError) {
        try {
          await execFile("python", [path.resolve(publisher), output], { timeout: 240000, windowsHide: true });
          session.published = digest;
          save(sessionFile, session);
        } catch (error) {
          activationError = (error.stderr || error.message).trim().slice(-450);
        }
      }
      if (activationError) return { completed: recipes.length, activationError: true, message: "Publishing the deployment needs a retry. " + activationError };
      return { completed: recipes.length, done: true, message: "Numen DEX and Asset Studio are active on numen-dex.nitopool.online." };
    }
    return { completed: recipes.length, done: true, message: "All contracts are finalized. The verified deployment manifest is ready." };
  }

  let queue = Promise.resolve();
  function serial(fn) {
    const next = queue.then(fn);
    queue = next.catch(() => {});
    return next;
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    if (req.headers.host !== host || (req.method === "POST" && req.headers.origin !== "http://" + host)) { res.writeHead(403); return res.end(); }
    try {
      if ((req.method === "GET" && req.url === "/state") || (req.method === "POST" && ["/prepare", "/retry-activation"].includes(req.url))) {
        res.setHeader("Content-Type", "application/json");
        const result = await serial(() => {
          if (req.url === "/retry-activation") activationError = null;
          return state(req.url === "/prepare");
        });
        return res.end(JSON.stringify({ operator: owner, chainId: project.chainId, total: recipes.length, ...result }));
      }
      if (req.method === "POST" && req.url === "/submitted") {
        let body = "";
        for await (const chunk of req) { body += chunk; if (body.length > 512) throw new Error("Invalid receipt."); }
        const { name, hash } = JSON.parse(body);
        if (typeof hash !== "string" || !/^0x[0-9a-f]{64}$/i.test(hash)) throw new Error("Invalid transaction hash.");
        await serial(async () => {
          if (session.hashes[name] === hash) return;
          if (session.pending?.name !== name) throw new Error("This contract is not pending.");
          session.pending.hash = hash; save(sessionFile, session);
        });
        res.writeHead(204); return res.end();
      }
      const assets = { "/": ["wallet.html", "text/html; charset=utf-8"], "/wallet.js": ["wallet.js", "text/javascript; charset=utf-8"] };
      const file = req.method === "GET" && Object.hasOwn(assets, req.url) && assets[req.url];
      if (!file) { res.writeHead(404); return res.end(); }
      res.setHeader("Content-Type", file[1]); res.end(fs.readFileSync(path.join(__dirname, file[0])));
    } catch (error) {
      res.writeHead(409, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: error.shortMessage || error.message }));
    }
  });
  server.on("error", (e) => { console.error(e.message); process.exitCode = 1; });
  server.listen(port, "127.0.0.1", () => console.log("Numen DEX operator wallet: http://" + host));
}

(async () => {
  if ((await rpc.getNetwork()).chainId !== BigInt(project.chainId)) throw new Error("Wrong network.");
  if (process.argv.includes("--estimate")) await estimate();
  else await serve();
})().catch((e) => { console.error(e.shortMessage || e.message); process.exitCode = 1; });
