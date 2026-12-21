# `@multiliquid/mcp-server` *(Community Prototype for Multiliquid / Uniform Labs)*

Zero-dependency **Model Context Protocol (MCP 2024-11-05)** server and **Live 24/7 Institutional RWA Liquidity & Spread Benchmark** wired directly to Multiliquid's live Ethereum + Solana API (`https://api.multiliquid.xyz/v1`).

> **Live Interactive Dashboard:** `https://tomsabay.github.io/multiliquid-rwa-mcp/` *(pulls all 76 live Ethereum + Solana RWA pairs & live `$10k / $100k / $1M` USDC swap quotes directly in the browser!)*

## 6 Native MCP Tools for AI Treasury Agents, Claude Desktop & Cursor

| Tool | Purpose |
|---|---|
| `multiliquid_get_deployments` | Live EVM + Solana RWA deployments, delegate contracts, and price adapters (`/v1/info`) |
| `multiliquid_list_rwa_pairs` | All live 24/7 atomic-swap RWA pairs (`WTGXX`, `BENJI`, `USTB`, `VBILL`, `JTRSY`, `ACRED`, `ULTRA`, `TSY`) & CP depth |
| `multiliquid_quote_rwa_swap` | Live zero-key swap quote with NAV alignment, fee breakdown, winner CP, and competing alternatives |
| `multiliquid_benchmark_spread_tiers` | Multi-tier (`$10k / $100k / $1M`) quote benchmark comparing price, CP winner, and RTT latency |
| `multiliquid_compare_evm_vs_solana` | Side-by-side live Ethereum Mainnet vs Solana Mainnet RWA pair & capital-provider depth comparison |
| `multiliquid_estimate_treasury_sweep` | Calculates daily/weekend/annual yield & spread break-even days vs TradFi T+1 redemption |

## Verify Live in 3 Seconds (Node 20+, Zero Dependencies)

```bash
npm test            # Unit suite
npm run test:live   # Live integration test against api.multiliquid.xyz/v1 (Ethereum + Solana Mainnet)
```

## License
MIT — Built by QuantEdge Labs (`Tomsabay`). Ready for transfer/official publishing under `@multiliquid` + unsigned swap calldata execution & Smithery/Glama registry integration.
