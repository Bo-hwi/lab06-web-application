import { readdirSync } from 'node:fs';
import path from 'node:path';

const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage', 'playwright-report', 'test-results', '.agent-patches']);

/** Lists files under `root`, skipping build output, dependencies and VCS data. */
export function listFiles(root: string, accept: (name: string) => boolean): string[] {
  const out: string[] = [];
  const visit = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) visit(path.join(dir, entry.name));
      } else if (entry.isFile() && accept(entry.name)) {
        out.push(path.join(dir, entry.name));
      }
    }
  };
  visit(root);
  return out.sort();
}
