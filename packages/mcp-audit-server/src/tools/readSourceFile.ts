import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { ToolInputError, resolveInside, toPosix } from '../paths.js';

export const MAX_SOURCE_BYTES = 200 * 1024;

export const ReadSourceFileInput = z.object({
  path: z.string().min(1).describe('File path relative to the repository root, e.g. apps/web/src/App.tsx'),
});

export const ReadSourceFileOutput = z.object({
  path: z.string(),
  bytes: z.number().int().nonnegative(),
  content: z.string(),
});

export type ReadSourceFileResult = z.infer<typeof ReadSourceFileOutput>;

/** Read-only: lets an agent inspect component code. Refuses env files, directories and large files. */
export function readSourceFile(repoRoot: string, target: string): ReadSourceFileResult {
  const fullPath = resolveInside(repoRoot, target);
  const name = path.basename(fullPath);
  if (name === '.env' || name.startsWith('.env.')) {
    throw new ToolInputError(`Refused: ${target} is an environment file and may contain secrets`);
  }

  let stats;
  try {
    stats = statSync(fullPath);
  } catch {
    throw new ToolInputError(`File not found: ${target}`);
  }
  if (!stats.isFile()) throw new ToolInputError(`Not a file: ${target}`);
  if (stats.size > MAX_SOURCE_BYTES) {
    throw new ToolInputError(`File too large: ${target} is ${stats.size} bytes (limit ${MAX_SOURCE_BYTES})`);
  }

  return {
    path: toPosix(path.relative(repoRoot, fullPath)),
    bytes: stats.size,
    content: readFileSync(fullPath, 'utf8'),
  };
}
