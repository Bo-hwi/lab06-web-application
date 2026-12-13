import { stdin, stdout } from 'node:process';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { google } from '@ai-sdk/google';
import { createMCPClient } from '@ai-sdk/mcp';
import { Experimental_StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';
import type { ModelMessage } from 'ai';
import { createQaAgent } from './qaAgent.js';

/**
 * Runs the QA agent against this repo through the real MCP server (stdio).
 * Usage: GOOGLE_GENERATIVE_AI_API_KEY=... npm run agent -w packages/mcp-audit-server
 * Every propose_a11y_patch call is shown here and needs an explicit "y"; Enter means deny.
 */
async function main() {
  if (!process.env['GOOGLE_GENERATIVE_AI_API_KEY']) {
    console.error('Set GOOGLE_GENERATIVE_AI_API_KEY first.');
    process.exit(1);
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(here, '../../../..');
  const serverEntry = path.resolve(here, '../server.ts');

  const mcp = await createMCPClient({
    transport: new Experimental_StdioMCPTransport({
      command: process.execPath,
      args: ['--import', 'tsx', serverEntry],
      env: { ...process.env, MCP_AUDIT_ROOT: repoRoot } as Record<string, string>,
    }),
  });
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const tools = await mcp.tools();
    const agent = createQaAgent({ model: google(process.env['QA_AGENT_MODEL'] ?? 'gemini-flash-latest'), tools });
    const messages: ModelMessage[] = [
      { role: 'user', content: 'Audit this repository for leaked secrets and clickable divs in apps/web/src, then report.' },
    ];

    for (let round = 0; round < 5; round += 1) {
      const result = await agent.generate({ messages });
      messages.push(...result.response.messages);

      const approvals = result.content.filter((part) => part.type === 'tool-approval-request');
      if (approvals.length === 0) {
        console.log(`\n${result.text}\n(steps used: ${result.steps.length})`);
        return;
      }

      const responses = [];
      for (const request of approvals) {
        console.log(`\nAgent wants to call ${request.toolCall.toolName} with ${JSON.stringify(request.toolCall.input)}`);
        const answer = await rl.question('Approve? [y/N] ');
        responses.push({ type: 'tool-approval-response' as const, approvalId: request.approvalId, approved: answer.trim().toLowerCase() === 'y' });
      }
      messages.push({ role: 'tool', content: responses });
    }
  } finally {
    rl.close();
    await mcp.close();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
