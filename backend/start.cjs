require("./services/env");

async function start() {
  const deployment = await require("./services/deployment.cjs")();
  if (!deployment) {
    const http = require("node:http");
    http.createServer((req, res) => {
      const health = req.method === "GET" && req.url === "/api/health";
      res.writeHead(health ? 200 : 503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ success: health, status: "awaiting_contracts", chainId: 32026 }));
    }).listen(Number(process.env.PORT || 5000), process.env.BIND_HOST || "127.0.0.1");
    return;
  }
  process.env.FACTORY_ADDRESS = deployment.contracts.NumenDEXFactory;
  process.env.ROUTER_ADDRESS = deployment.contracts.NumenDEXRouter;
  require("./server");
}
start().catch((error) => { console.error(error.message); process.exitCode = 1; });
