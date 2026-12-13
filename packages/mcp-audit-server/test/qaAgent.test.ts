import { tool } from 'ai';
import type { ModelMessage } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { MAX_AGENT_STEPS, createQaAgent } from '../src/agent/qaAgent.js';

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

function makeTools() {
  const scan = vi.fn(async () => ({ findingCount: 0 }));
  const patch = vi.fn(async () => ({ patchPath: '.agent-patches/x.patch' }));
  const tools = {
    scan_env_secrets: tool({ description: 'scan', inputSchema: z.object({ rootDir: z.string() }), execute: scan }),
    propose_a11y_patch: tool({
      description: 'patch',
      inputSchema: z.object({ filePath: z.string(), issue: z.literal('clickable-div') }),
      execute: patch,
    }),
  };
  return { tools, scan, patch };
}

describe('QA ToolLoopAgent', () => {
  it(`stops after ${MAX_AGENT_STEPS} steps even if the model never stops calling tools`, async () => {
    const { tools, scan } = makeTools();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCallStep('scan_env_secrets', { rootDir: '.' }) });

    const result = await createQaAgent({ model, tools }).generate({ prompt: 'audit' });

    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(scan).toHaveBeenCalledTimes(MAX_AGENT_STEPS);
  });

  it('pauses for approval before propose_a11y_patch and does not run it', async () => {
    const { tools, patch } = makeTools();
    const model = new MockLanguageModelV4({
      doGenerate: async () => toolCallStep('propose_a11y_patch', { filePath: 'apps/web/src/A.tsx', issue: 'clickable-div' }),
    });

    const result = await createQaAgent({ model, tools }).generate({ prompt: 'fix it' });

    const approvals = result.content.filter((part) => part.type === 'tool-approval-request');
    expect(approvals).toHaveLength(1);
    expect(approvals[0]?.toolCall.toolName).toBe('propose_a11y_patch');
    expect(patch).not.toHaveBeenCalled();
  });

  it.each([
    [false, 0],
    [true, 1],
  ])('approved=%s runs the patch tool %i time(s)', async (approved, expectedCalls) => {
    const { tools, patch } = makeTools();
    const model = new MockLanguageModelV4({
      doGenerate: [
        toolCallStep('propose_a11y_patch', { filePath: 'apps/web/src/A.tsx', issue: 'clickable-div' }),
        textStep('done'),
        textStep('done'),
      ],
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

    expect(patch).toHaveBeenCalledTimes(expectedCalls);
  });

  it('refuses a tool set without the mutating tool, so the approval rule cannot silently miss', () => {
    const model = new MockLanguageModelV4();
    expect(() => createQaAgent({ model, tools: {} })).toThrow(/propose_a11y_patch/);
  });
});
