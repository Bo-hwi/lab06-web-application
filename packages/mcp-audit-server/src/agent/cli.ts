/**
 * Manual run with Gemini (needs GOOGLE_GENERATIVE_AI_API_KEY). Not used by tests.
 *   npm run dev:http -w packages/mcp-audit-server     (terminal 1)
 *   npm run agent -w packages/mcp-audit-server        (terminal 2)
 * Approval requests are printed and answered on stdin (y/N). Each step's tool calls are logged to stderr.
 * Default model gemini-3.8-flash: the Gemini 2.5 models are served only to projects that used them before
 * (https://ai.google.dev/gemini-api/docs/deprecations). Override with GEMINI_MODEL.
 */
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { google } from '@ai-sdk/google';
import type { ModelMessage } from 'ai';
import { loadAgentTools } from './auditTools.js';
import { createQaAgent } from './qaAgent.js';

const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const mcpUrl = process.env['MCP_URL'] ?? 'http://127.0.0.1:3333/mcp';

const { tools, close } = await loadAgentTools({ mcpUrl, repoRoot });
const agent = createQaAgent({ model: google(process.env['GEMINI_MODEL'] ?? 'gemini-3.8-flash'), tools });
const rl = createInterface({ input: process.stdin, output: process.stderr });

try {
  let loggedSteps = 0;
  const messages: ModelMessage[] = [{ role: 'user', content: 'Audit this repository and report what you find.' }];
  for (;;) {
    const result = await agent.generate({ messages });
    for (const step of result.steps) {
      const calls = step.toolCalls.map((call) => call.toolName).join(', ') || '(text only)';
      console.error(`[agent] step ${++loggedSteps}: ${calls}`);
    }
    messages.push(...result.response.messages);
    const requests = result.content.filter((part) => part.type === 'tool-approval-request');
    if (requests.length === 0) {
      console.log(result.text);
      break;
    }
    for (const request of requests) {
      const answer = await rl.question(`Approve ${request.toolCall.toolName} ${JSON.stringify(request.toolCall.input).slice(0, 200)}? (y/N) `);
      messages.push({ role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, approved: answer.trim().toLowerCase() === 'y' }] });
    }
  }
} finally {
  rl.close();
  await close();
}
