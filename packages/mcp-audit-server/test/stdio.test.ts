import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/client';
import { describe, expect, it } from 'vitest';

const serverEntry = fileURLToPath(new URL('../src/server.ts', import.meta.url));

describe('stdio transport discipline', () => {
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
      params: { protocolVersion: LATEST_PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'stdio-test', version: '1.0.0' } },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_source_file', arguments: { path: 'does/not/exist.ts' } } });

    try {
      await expect.poll(() => stdout.includes('"id":3'), { timeout: 20_000, interval: 100 }).toBe(true);
    } finally {
      child.kill();
    }

    const lines = stdout.split('\n').filter((line) => line.trim() !== '');
    for (const line of lines) {
      expect(() => JSON.parse(line), `non-JSON stdout line: ${line}`).not.toThrow();
      expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    }
    const messages = lines.map((line) => JSON.parse(line) as { id?: number; result?: Record<string, unknown> });
    expect(messages.find((m) => m.id === 2)?.result?.['tools']).toHaveLength(3);
    expect(messages.find((m) => m.id === 3)?.result).toMatchObject({ isError: true });
    expect(stderr).toContain('[mcp-audit-server] ready on stdio');
  });
});
