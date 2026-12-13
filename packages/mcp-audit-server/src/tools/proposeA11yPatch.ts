import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createTwoFilesPatch } from 'diff';
import { z } from 'zod';
import { ToolInputError, resolveInside, toPosix } from '../paths.js';
import { findDivOpeningTags, isInaccessibleClickableDiv } from './auditWcagButtons.js';

/** Only components in the web app may be patched. */
export const PATCHABLE_ROOT = 'apps/web/src';
export const PATCH_DIR = '.agent-patches';

export const ProposeA11yPatchInput = z.object({
  filePath: z.string().describe(`Component file under ${PATCHABLE_ROOT}, relative to the repository root`),
  issue: z.literal('clickable-div').describe('Accessibility issue to fix; currently clickable <div> elements'),
});

export const ProposeA11yPatchOutput = z.object({
  patchPath: z.string(),
  replacedElements: z.number().int(),
  diff: z.string(),
});

export type ProposeA11yPatchResult = z.infer<typeof ProposeA11yPatchOutput>;

interface Edit {
  start: number;
  end: number;
  replacement: string;
}

function toButtonOpeningTag(tag: string): string {
  return tag
    .replace(/^<div/, '<button type="button"')
    .replace(/\s+role\s*=\s*(?:"button"|'button'|\{\s*['"]button['"]\s*\})/, '')
    .replace(/\s+tabIndex\s*=\s*(?:\{[^}]*\}|"[^"]*"|'[^']*')/, '');
}

/** Index of the `</div>` that closes the tag ending at `from`, accounting for nested and self-closing divs. */
function findClosingDiv(source: string, from: number, selfClosingStarts: Set<number>): number | null {
  const token = /<div(?=[\s>/])|<\/div>/g;
  token.lastIndex = from;
  let depth = 1;
  for (let match = token.exec(source); match; match = token.exec(source)) {
    if (match[0] === '</div>') {
      depth -= 1;
      if (depth === 0) return match.index;
    } else if (!selfClosingStarts.has(match.index)) {
      depth += 1;
    }
  }
  return null;
}

/** Rewrites every inaccessible clickable <div> into <button type="button">. Pure: returns the new source. */
export function rewriteClickableDivs(source: string): { output: string; replaced: number } {
  const tags = findDivOpeningTags(source);
  const selfClosingStarts = new Set(tags.filter((tag) => tag.text.endsWith('/>')).map((tag) => tag.start));
  const edits: Edit[] = [];

  for (const tag of tags) {
    if (!isInaccessibleClickableDiv(tag.text)) continue;
    edits.push({ start: tag.start, end: tag.end, replacement: toButtonOpeningTag(tag.text) });
    if (!selfClosingStarts.has(tag.start)) {
      const close = findClosingDiv(source, tag.end, selfClosingStarts);
      if (close === null) throw new ToolInputError(`Unbalanced <div> at offset ${tag.start}`);
      edits.push({ start: close, end: close + '</div>'.length, replacement: '</button>' });
    }
  }

  let output = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
  }
  return { output, replaced: edits.filter((edit) => edit.replacement !== '</button>').length };
}

/**
 * MUTATING (writes a .patch file, never the source). The agent may call it only after human approval;
 * the developer applies the patch with `git apply`.
 */
export function proposeA11yPatch(
  repoRoot: string,
  filePath: string,
  now: Date = new Date(),
): ProposeA11yPatchResult {
  const allowedRoot = resolveInside(repoRoot, PATCHABLE_ROOT);
  const absolute = resolveInside(allowedRoot, path.relative(PATCHABLE_ROOT, filePath));
  if (!absolute.endsWith('.tsx')) throw new ToolInputError('Only .tsx components can be patched');

  let source: string;
  try {
    source = readFileSync(absolute, 'utf8');
  } catch {
    throw new ToolInputError(`File not found: ${filePath}`);
  }

  const { output, replaced } = rewriteClickableDivs(source);
  if (replaced === 0) throw new ToolInputError(`No clickable <div> found in ${filePath}`);

  const relative = toPosix(path.relative(repoRoot, absolute));
  const diff = createTwoFilesPatch(`a/${relative}`, `b/${relative}`, source, output, undefined, undefined, { context: 3 })
    .split('\n')
    .filter((line) => !line.startsWith('==='))
    .join('\n');

  const patchDir = path.join(repoRoot, PATCH_DIR);
  mkdirSync(patchDir, { recursive: true });
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const patchFile = path.join(patchDir, `${stamp}-${path.basename(absolute)}.patch`);
  writeFileSync(patchFile, diff);

  return { patchPath: toPosix(path.relative(repoRoot, patchFile)), replacedElements: replaced, diff };
}
