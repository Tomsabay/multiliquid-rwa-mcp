import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, handleRpcMessage, handleToolCall } from '../src/server.mjs';

test('MCP initialize & tools/list expose all 6 Multiliquid RWA tools', async () => {
  const init = await handleRpcMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, '@multiliquid/mcp-server');
  const list = await handleRpcMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  assert.equal(list.result.tools.length, TOOLS.length);
  assert.equal(TOOLS.length, 6);
});

test('multiliquid_estimate_treasury_sweep calculates break-even days cleanly', async () => {
  const res = await handleToolCall('multiliquid_estimate_treasury_sweep', {
    usdc_amount: 10000000,
    apy_pct: 4.5,
    spread_bps: 2.0,
  });
  assert.equal(res.grossAnnualYieldUsd, 450000);
  assert.equal(res.roundTripCostUsd, 2000);
  assert.ok(res.breakEvenDays < 2);
});

test('LIVE: Ethereum + Solana pairs & real-time zero-key RWA quotes', { skip: !process.env.LIVE_TEST }, async () => {
  const cmp = await handleToolCall('multiliquid_compare_evm_vs_solana', {});
  assert.ok(cmp.evmMainnet.totalPairs >= 10, `Expected EVM pairs, got ${cmp.evmMainnet.totalPairs}`);
  assert.ok(cmp.solanaMainnet.totalPairs >= 5, `Expected Solana pairs, got ${cmp.solanaMainnet.totalPairs}`);

  const q = await handleToolCall('multiliquid_quote_rwa_swap', {
    network: 'evm-mainnet',
    input_token: 'USDC',
    output_token: 'TSY',
    amount_in: '100000',
  });
  assert.ok(Number(q.amountOut) > 0, `Unexpected quote: ${JSON.stringify(q)}`);

  const bench = await handleToolCall('multiliquid_benchmark_spread_tiers', {
    network: 'evm-mainnet',
    input_symbol: 'USDC',
    output_symbol: 'WTGXX',
    amounts: ['10000', '100000'],
  });
  assert.equal(bench.tiers.length, 2);
});
