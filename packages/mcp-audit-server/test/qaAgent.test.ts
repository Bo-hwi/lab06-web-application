import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { tool } from 'ai';
import type { ModelMessage } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { PATCH_DIR, createApplyPatchTool } from '../src/agent/applyPatchTool.js';
import { MAX_AGENT_STEPS, createQaAgent } from '../src/agent/qaAgent.js';
import { makeRepo } from './helpers.js';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

let callCounter = 0;
function toolCallStep(toolName: string, input: object) {
  callCounter += 1;
  return {
    content: [{ type: 'tool-call' as const, toolCallId: `call-${callCounter}`, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls' as const, raw: 'tool_calls' },
    usage,
    warnings: [],
  };
}

function textStep(text: string) {
  return { content: [{ type: 'text' as const, text }], finishReason: { unified: 'stop' as const, raw: 'stop' }, usage, warnings: [] };
}

const PATCH_INPUT = {
  filePath: 'apps/web/src/Options.tsx',
  patch: '--- a/apps/web/src/Options.tsx\n+++ b/apps/web/src/Options.tsx\n@@ -1 +1 @@\n-<div onClick={go}>\n+<button type="button" onClick={go}>\n',
  reason: 'clickable-div at line 1',
};

function setup() {
  const repoRoot = makeRepo({ 'apps/web/src/Options.tsx': 'export const O = () => <div onClick={go}>x</div>;\n' });
  const scan = vi.fn(async () => ({ findingCount: 0 }));
  const tools = {
    check_env_leaks: tool({ description: 'scan', inputSchema: z.object({ rootDir: z.string() }), execute: scan }),
    applyPatch: createApplyPatchTool(repoRoot),
  };
  const patchFiles = () => (existsSync(path.join(repoRoot, PATCH_DIR)) ? readdirSync(path.join(repoRoot, PATCH_DIR)) : []);
  return { repoRoot, tools, scan, patchFiles };
}

describe('QA ToolLoopAgent (Ex 2.2)', () => {
  it(`stops after exactly ${MAX_AGENT_STEPS} steps when the model never stops calling tools`, async () => {
    const { tools, scan } = setup();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCallStep('check_env_leaks', { rootDir: '.' }) });

    const result = await createQaAgent({ model, tools }).generate({ prompt: 'audit' });

    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(scan).toHaveBeenCalledTimes(MAX_AGENT_STEPS);
  });

  it('pauses before applyPatch and writes no file until a human answers', async () => {
    const { tools, patchFiles } = setup();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCallStep('applyPatch', PATCH_INPUT) });

    const result = await createQaAgent({ model, tools }).generate({ prompt: 'fix it' });

    const approvals = result.content.filter((part) => part.type === 'tool-approval-request');
    expect(approvals).toHaveLength(1);
    expect(approvals[0]?.toolCall.toolName).toBe('applyPatch');
    expect(patchFiles()).toEqual([]);
  });

  it.each([
    [false, 0],
    [true, 1],
  ])('approved=%s writes %i patch file(s) and never touches the source', async (approved, expectedFiles) => {
    const { tools, patchFiles, repoRoot } = setup();
    const model = new MockLanguageModelV4({
      doGenerate: [toolCallStep('applyPatch', PATCH_INPUT), textStep('done'), textStep('done')],
    });
    const agent = createQaAgent({ model, tools });

    const first = await agent.generate({ prompt: 'fix it' });
    const request = first.content.find((part) => part.type === 'tool-approval-request');
    if (!request) throw new Error('expected an approval request');

    const messages: ModelMessage[] = [
      { role: 'user', content: 'fix it' },
      ...first.response.messages,
      { role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, approved }] },
    ];
    await agent.generate({ messages });

    expect(patchFiles()).toHaveLength(expectedFiles);
    const { readFileSync } = await import('node:fs');
    expect(readFileSync(path.join(repoRoot, 'apps/web/src/Options.tsx'), 'utf8')).toContain('<div onClick');
  });

  it('refuses a tool set without applyPatch, so a renamed tool cannot escape the approval gate', () => {
    expect(() => createQaAgent({ model: new MockLanguageModelV4(), tools: {} })).toThrow(/applyPatch/);
  });

  it('applyPatch refuses a target outside the repository', async () => {
    const { tools } = setup();
    const execute = tools.applyPatch.execute;
    if (!execute) throw new Error('applyPatch has no execute');
    await expect(
      execute({ ...PATCH_INPUT, filePath: '../../etc/passwd' }, { toolCallId: 'x', messages: [], context: {} } as never),
    ).rejects.toThrow(/outside the allowed directory/);
  });
});
