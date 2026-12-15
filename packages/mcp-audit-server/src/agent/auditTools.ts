import { createMCPClient } from '@ai-sdk/mcp';
import type { ToolSet } from 'ai';
import { createApplyPatchTool } from './applyPatchTool.js';

/**
 * Connects to this repository's MCP server over Streamable HTTP (see src/http.ts) and returns its tools,
 * plus the local `applyPatch` tool. Call `close()` when the agent run ends.
 */
export async function loadAgentTools(options: { mcpUrl: string; repoRoot: string }): Promise<{ tools: ToolSet; close: () => Promise<void> }> {
  const client = await createMCPClient({ transport: { type: 'http', url: options.mcpUrl }, clientName: 'lab06-qa-agent' });
  const mcpTools = await client.tools();
  return {
    tools: { ...mcpTools, applyPatch: createApplyPatchTool(options.repoRoot) },
    close: () => client.close(),
  };
}
