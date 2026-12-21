/**
 * Multiliquid (Uniform Labs) Zero-Dependency MCP Server (JSON-RPC 2.0 / MCP 2024-11-05).
 * Connects AI treasury agents, Claude Desktop, and Cursor directly to Multiliquid's
 * live Ethereum + Solana RWA atomic-swap infrastructure (https://api.multiliquid.xyz/v1).
 */

export const API_BASE = 'https://api.multiliquid.xyz/v1';
export const SERVER_INFO = { name: '@multiliquid/mcp-server', version: '0.1.0' };
const DEFAULT_USER_EVM = '0x2222222222222222222222222222222222222222';
const DEFAULT_USER_SVM = '11111111111111111111111111111111';

async function fetchJsonTimed(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const resp = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'Multiliquid-MCP/0.1.0' },
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - t0);
    const text = await resp.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 600) };
    }
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${url}: ${JSON.stringify(data).slice(0, 240)}`);
    }
    return { status: resp.status, latencyMs, data };
  } finally {
    clearTimeout(timer);
  }
}

export const TOOLS = [
  {
    name: 'multiliquid_get_deployments',
    description: 'Fetch live Multiliquid RWA protocol deployments, contract addresses, delegate contracts, and price adapters across Ethereum Mainnet, Sepolia, Solana Mainnet, and Solana Devnet.',
    inputSchema: {
      type: 'object',
      properties: {
        family: { type: 'string', enum: ['all', 'evm', 'svm'], description: 'Filter by chain family (default: all).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'multiliquid_list_rwa_pairs',
    description: 'List all live 24/7 atomic-swap RWA pairs (e.g. USDC <-> WTGXX, BENJI, USTB, VBILL, JTRSY, ACRED, ULTRA) and active capital provider depth on Ethereum or Solana.',
    inputSchema: {
      type: 'object',
      properties: {
        network: {
          type: 'string',
          enum: ['evm-mainnet', 'svm-mainnet', 'evm-sepolia', 'svm-devnet'],
          description: 'Target network (default: evm-mainnet).',
        },
        symbol_filter: { type: 'string', description: 'Optional token symbol filter (e.g. "WTGXX", "BENJI", "USTB").' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'multiliquid_quote_rwa_swap',
    description: 'Fetch a live zero-key Multiliquid RWA swap quote with NAV alignment, fee breakdown, winning capital provider, and competing alternative quotes.',
    inputSchema: {
      type: 'object',
      properties: {
        network: { type: 'string', enum: ['evm-mainnet', 'svm-mainnet', 'evm-sepolia', 'svm-devnet'] },
        input_token: { type: 'string', description: 'Input token symbol (e.g. "USDC") OR contract/mint address.' },
        output_token: { type: 'string', description: 'Output token symbol (e.g. "WTGXX", "TSY", "USTB", "BENJI") OR contract/mint address.' },
        amount_in: { type: 'string', description: 'Exact input amount in human token units (e.g. "100000" for 100,000 USDC).' },
        user: { type: 'string', description: 'Optional wallet address (defaults to indicative quote address).' },
      },
      required: ['input_token', 'output_token', 'amount_in'],
      additionalProperties: false,
    },
  },
  {
    name: 'multiliquid_benchmark_spread_tiers',
    description: 'Benchmark live Multiliquid quotes across multiple ticket sizes (e.g. $10k, $100k, $1M USDC) for a given RWA pair to compare effective price, spread bps, fee structure, and competing capital providers.',
    inputSchema: {
      type: 'object',
      properties: {
        network: { type: 'string', enum: ['evm-mainnet', 'svm-mainnet'] },
        input_symbol: { type: 'string', description: 'Default: USDC.' },
        output_symbol: { type: 'string', description: 'Target RWA token symbol (e.g. WTGXX, USTB, BENJI, TSY).' },
        amounts: {
          type: 'array',
          items: { type: 'string' },
          description: 'Ticket sizes in input token units (default: ["10000", "100000", "1000000"]).',
        },
      },
      required: ['output_symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'multiliquid_compare_evm_vs_solana',
    description: 'Compare live Multiliquid RWA pair availability and capital-provider depth side-by-side between Ethereum Mainnet (evm-mainnet) and Solana Mainnet (svm-mainnet).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'multiliquid_estimate_treasury_sweep',
    description: 'Estimate annual yield and 24/7 instant-liquidity advantage of sweeping idle USDC treasury balances into an RWA money-market fund via Multiliquid versus T+1 TradFi redemption.',
    inputSchema: {
      type: 'object',
      properties: {
        usdc_amount: { type: 'number', description: 'Idle treasury USDC balance (e.g. 5000000).' },
        apy_pct: { type: 'number', description: 'Assumed RWA MMF APY % (default: 4.5).' },
        spread_bps: { type: 'number', description: 'Round-trip swap spread in bps (default: 2.0).' },
      },
      required: ['usdc_amount'],
      additionalProperties: false,
    },
  },
];

async function resolvePairTokens(network, inputToken, outputToken) {
  const looksLikeAddr = (s) => s.startsWith('0x') || s.length > 24;
  if (looksLikeAddr(inputToken) && looksLikeAddr(outputToken)) {
    return { inAddr: inputToken, outAddr: outputToken, pair: null };
  }
  const { data } = await fetchJsonTimed(`${API_BASE}/swap/pairs?network=${encodeURIComponent(network)}`);
  const pairs = data.pairs || [];
  const inUpper = inputToken.trim().toUpperCase();
  const outUpper = outputToken.trim().toUpperCase();
  const found = pairs.find(
    (p) =>
      (p.inputToken.symbol.toUpperCase() === inUpper || p.inputToken.address.toLowerCase() === inputToken.toLowerCase()) &&
      (p.outputToken.symbol.toUpperCase() === outUpper || p.outputToken.address.toLowerCase() === outputToken.toLowerCase())
  );
  if (!found) {
    const sample = pairs.slice(0, 10).map((p) => `${p.inputToken.symbol}->${p.outputToken.symbol}`).join(', ');
    throw new Error(`Pair ${inputToken}->${outputToken} not listed on ${network}. Sample pairs: ${sample}`);
  }
  return { inAddr: found.inputToken.address, outAddr: found.outputToken.address, pair: found };
}

export async function handleToolCall(name, args = {}) {
  switch (name) {
    case 'multiliquid_get_deployments': {
      const fam = args.family || 'all';
      const { latencyMs, data } = await fetchJsonTimed(`${API_BASE}/info`);
      const out = fam === 'all' ? data : { [fam]: data[fam] };
      return { fetchedAtUtc: new Date().toISOString(), latencyMs, deployments: out };
    }

    case 'multiliquid_list_rwa_pairs': {
      const network = args.network || 'evm-mainnet';
      const { latencyMs, data } = await fetchJsonTimed(`${API_BASE}/swap/pairs?network=${encodeURIComponent(network)}`);
      let pairs = (data.pairs || []).map((p) => ({
        pair: `${p.inputToken.symbol} -> ${p.outputToken.symbol}`,
        input: { symbol: p.inputToken.symbol, issuer: p.inputToken.issuer, address: p.inputToken.address, decimals: p.inputToken.decimals },
        output: { symbol: p.outputToken.symbol, issuer: p.outputToken.issuer, address: p.outputToken.address, decimals: p.outputToken.decimals },
        capitalProvidersCount: (p.capitalProviders || []).length,
        capitalProviders: (p.capitalProviders || []).map((c) => c.name),
      }));
      if (args.symbol_filter) {
        const f = args.symbol_filter.trim().toUpperCase();
        pairs = pairs.filter((p) => p.input.symbol.toUpperCase().includes(f) || p.output.symbol.toUpperCase().includes(f));
      }
      return { network, latencyMs, count: pairs.length, pairs };
    }

    case 'multiliquid_quote_rwa_swap': {
      const network = args.network || 'evm-mainnet';
      const { inAddr, outAddr } = await resolvePairTokens(network, args.input_token, args.output_token);
      const user = args.user || (network.startsWith('svm') ? DEFAULT_USER_SVM : DEFAULT_USER_EVM);
      const qs = new URLSearchParams({
        network,
        inputToken: inAddr,
        outputToken: outAddr,
        amountIn: String(args.amount_in),
        user,
      });
      const { latencyMs, data } = await fetchJsonTimed(`${API_BASE}/swap/quote?${qs.toString()}`);
      return {
        network,
        latencyMs,
        pair: `${data.inputToken?.symbol} -> ${data.outputToken?.symbol}`,
        amountIn: data.amountIn,
        amountOut: data.amountOut,
        price: data.price,
        indicative: data.indicative,
        capitalProvider: data.capitalProvider,
        alternativesCount: (data.alternatives || []).length,
        fees: data.fees,
        nav: data.nav,
      };
    }

    case 'multiliquid_benchmark_spread_tiers': {
      const network = args.network || 'evm-mainnet';
      const inSym = args.input_symbol || 'USDC';
      const outSym = args.output_symbol;
      const amounts = args.amounts?.length ? args.amounts : ['10000', '100000', '1000000'];
      const { inAddr, outAddr } = await resolvePairTokens(network, inSym, outSym);
      const user = network.startsWith('svm') ? DEFAULT_USER_SVM : DEFAULT_USER_EVM;

      const tiers = await Promise.all(
        amounts.map(async (amt) => {
          try {
            const qs = new URLSearchParams({ network, inputToken: inAddr, outputToken: outAddr, amountIn: String(amt), user });
            const { latencyMs, data } = await fetchJsonTimed(`${API_BASE}/swap/quote?${qs.toString()}`);
            return {
              amountIn: amt,
              amountOut: data.amountOut,
              price: data.price,
              latencyMs,
              winnerProvider: data.capitalProvider?.name || data.capitalProvider?.id || 'n/a',
              alternativesCount: (data.alternatives || []).length,
              fees: (data.fees || []).map((f) => ({ type: f.type, amount: f.amount, paidBy: f.paidBy })),
            };
          } catch (err) {
            return { amountIn: amt, error: String(err.message || err) };
          }
        })
      );
      return { network, pair: `${inSym} -> ${outSym}`, benchmarkedAtUtc: new Date().toISOString(), tiers };
    }

    case 'multiliquid_compare_evm_vs_solana': {
      const [evm, svm] = await Promise.all([
        fetchJsonTimed(`${API_BASE}/swap/pairs?network=evm-mainnet`),
        fetchJsonTimed(`${API_BASE}/swap/pairs?network=svm-mainnet`),
      ]);
      const summarize = (pairs) => {
        const assets = new Set();
        let maxCp = 0;
        for (const p of pairs) {
          assets.add(p.inputToken.symbol);
          assets.add(p.outputToken.symbol);
          maxCp = Math.max(maxCp, (p.capitalProviders || []).length);
        }
        return { totalPairs: pairs.length, uniqueSymbols: [...assets].sort(), maxCapitalProvidersOnPair: maxCp };
      };
      return {
        comparedAtUtc: new Date().toISOString(),
        evmMainnet: { latencyMs: evm.latencyMs, ...summarize(evm.data.pairs || []) },
        solanaMainnet: { latencyMs: svm.latencyMs, ...summarize(svm.data.pairs || []) },
      };
    }

    case 'multiliquid_estimate_treasury_sweep': {
      const principal = Number(args.usdc_amount);
      if (!Number.isFinite(principal) || principal <= 0) throw new Error('usdc_amount must be a positive number.');
      const apy = Number(args.apy_pct ?? 4.5);
      const spreadBps = Number(args.spread_bps ?? 2.0);
      const grossAnnualUsd = principal * (apy / 100);
      const roundTripCostUsd = principal * (spreadBps / 10000);
      const breakEvenDays = roundTripCostUsd / (grossAnnualUsd / 365);
      return {
        principalUsdc: principal,
        assumedApyPct: apy,
        roundTripSpreadBps: spreadBps,
        grossAnnualYieldUsd: Number(grossAnnualUsd.toFixed(2)),
        dailyYieldUsd: Number((grossAnnualUsd / 365).toFixed(2)),
        weekendExtraYieldUsd_48h: Number(((grossAnnualUsd / 365) * 2).toFixed(2)),
        roundTripCostUsd: Number(roundTripCostUsd.toFixed(2)),
        breakEvenDays: Number(breakEvenDays.toFixed(2)),
        settlementAdvantage: 'Atomic 24/7/365 USDC <-> RWA swap vs TradFi T+1 / weekend lockup.',
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleRpcMessage(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: SERVER_INFO },
    };
  }
  if (method === 'notifications/initialized') return null;
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (method === 'tools/call') {
    try {
      const out = await handleToolCall(params?.name, params?.arguments || {});
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } };
    } catch (err) {
      return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: String(err.message || err) }) }] } };
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}
