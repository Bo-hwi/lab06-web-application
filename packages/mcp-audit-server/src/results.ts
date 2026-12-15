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
 * Expected failures (bad path, missing file, refused file) become an error frame the calling model can read
 * and correct: `{ isError: true, content: [{ type: 'text', text }] }`. Anything unexpected is rethrown.
 */
export function toolError(err: unknown): { isError: true; content: TextContent[] } {
  if (err instanceof ToolInputError) {
    return { isError: true, content: [{ type: 'text', text: err.message }] };
  }
  throw err;
}
