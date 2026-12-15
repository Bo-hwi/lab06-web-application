import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { tool } from 'ai';
import { z } from 'zod';
import { resolveInside, toPosix } from '../paths.js';

export const PATCH_DIR = '.agent-patches';

export const ApplyPatchInput = z.object({
  filePath: z.string().min(1).describe('Source file the patch targets, relative to the repository root'),
  patch: z.string().min(1).max(20_000).describe('Unified diff for that file'),
  reason: z.string().min(1).max(500).describe('Which audit finding this fixes'),
});

/**
 * The only state-mutating tool. It writes the proposed diff to `.agent-patches/` (git-ignored) for human review;
 * it never edits source files. The agent gates it behind `toolApproval: { applyPatch: 'user-approval' }`.
 */
export function createApplyPatchTool(repoRoot: string) {
  return tool({
    description:
      'MUTATING: writes a unified diff for one source file to .agent-patches/ for human review. Does not edit source. Requires user approval.',
    inputSchema: ApplyPatchInput,
    execute: async ({ filePath, patch, reason }) => {
      const target = resolveInside(repoRoot, filePath);
      const relativeTarget = toPosix(path.relative(repoRoot, target));
      const dir = path.join(repoRoot, PATCH_DIR);
      mkdirSync(dir, { recursive: true });
      const name = `${relativeTarget.replace(/[^A-Za-z0-9._-]/g, '_')}-${Date.now()}.patch`;
      writeFileSync(path.join(dir, name), `# ${reason}\n${patch}\n`);
      return { patchPath: `${PATCH_DIR}/${name}`, target: relativeTarget };
    },
  });
}
