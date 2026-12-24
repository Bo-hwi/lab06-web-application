import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/client';
import { describe, expect, it } from 'vitest';

const serverEntry = fileURLToPath(new URL('../src/server.ts', import.meta.url));

describe('stdio transport purity', () => {
  it('writes only JSON-RPC frames to stdout and diagnostics to stderr', async () => {
    const child = spawn(process.execPath, ['--import', 'tsx', serverEntry], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));

    const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: LATEST_PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'purity-test', version: '1.0.0' } },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });

    try {
      await expect.poll(() => stdout.includes('"id":2'), { timeout: 20_000, interval: 100 }).toBe(true);
    } finally {
      child.kill();
    }

    const lines = stdout.split('\n').filter((line) => line.trim() !== '');
    for (const line of lines) {
      expect(() => JSON.parse(line), `non-JSON stdout line: ${line}`).not.toThrow();
    }
    const listResponse = lines.map((line) => JSON.parse(line) as { id?: number; result?: { tools: unknown[] } }).find((m) => m.id === 2);
    expect(listResponse?.result?.tools).toHaveLength(5);
    expect(stderr).toContain('[mcp-audit-server] ready');
  });
});
