import { realpathSync } from 'node:fs';
import path from 'node:path';

/** Thrown for expected, recoverable tool errors; the server turns it into an `isError: true` result. */
export class ToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ToolInputError';
  }
}

/** Resolves `target` against `root` and refuses anything that escapes `root` (path traversal, other absolute paths). */
export function resolveInside(root: string, target: string): string {
  const base = realpathSync(root);
  const resolved = path.resolve(base, target);
  const relative = path.relative(base, resolved);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new ToolInputError(`Path is outside the allowed directory: ${target}`);
  }
  return resolved;
}

export function toPosix(filePath: string): string {
  return filePath.split(path.sep).join('/');
}
