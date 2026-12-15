import { ToolInputError } from './paths.js';

export interface TextContent {
  type: 'text';
  text: string;
}

/** Successful result: human-readable text plus machine-readable `structuredContent` (matches the tool's outputSchema). */
export function ok<T extends Record<string, unknown>>(result: T) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
}

/**
 * Audit result (Sprint 3, TASK_DECOMPOSITION C2): when the scan finds defects, the tool still completes and returns
 * `structuredContent`, but sets `isError: true` so the host model treats the result as a failure to act on.
 * This is a tool-level error inside a normal JSON-RPC response, not a protocol error.
 */
export function auditResult<T extends { findingCount: number } & Record<string, unknown>>(result: T, summary: string) {
  const text = `${summary}: ${result.findingCount} finding(s)\n${JSON.stringify(result)}`;
  return {
    ...(result.findingCount > 0 ? { isError: true } : {}),
    content: [{ type: 'text' as const, text }],
    structuredContent: result,
  };
}

/**
 * Expected failures (bad path, missing file, refused file) become an error frame the calling model can read
 * and correct: `{ isError: true, content: [{ type: 'text', text }] }`. Anything unexpected is rethrown.
 */
export function toolError(err: unknown): { isError: true; content: TextContent[] } {
  if (err instanceof ToolInputError) {
    return { isError: true, content: [{ type: 'text', text: err.message }] };
  }
  throw err;
}
