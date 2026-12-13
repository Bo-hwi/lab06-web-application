import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resolveInside, toPosix } from '../paths.js';
import { listFiles } from '../walk.js';

export const AuditWcagButtonsInput = z.object({
  rootDir: z.string().default('apps/web/src').describe('Directory with .tsx components, relative to the repository root'),
});

export const ClickableDivSchema = z.object({
  file: z.string(),
  line: z.number().int(),
  snippet: z.string(),
});

export const AuditWcagButtonsOutput = z.object({
  scannedFiles: z.number().int(),
  violationCount: z.number().int(),
  violations: z.array(ClickableDivSchema),
});

export type AuditWcagButtonsResult = z.infer<typeof AuditWcagButtonsOutput>;

export interface JsxOpeningTag {
  start: number;
  end: number;
  text: string;
}

/** Finds `<div ...>` opening tags, skipping `>` inside `{...}` expressions and quoted strings (e.g. `onClick={() => x}`). */
export function findDivOpeningTags(source: string): JsxOpeningTag[] {
  const tags: JsxOpeningTag[] = [];
  const opener = /<div(?=[\s>/])/g;
  for (const match of source.matchAll(opener)) {
    const start = match.index;
    let depth = 0;
    let quote: string | null = null;
    for (let i = start + 4; i < source.length; i += 1) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
      } else if (ch === '>' && depth === 0) {
        tags.push({ start, end: i + 1, text: source.slice(start, i + 1) });
        break;
      }
    }
  }
  return tags;
}

/** A clickable div is accessible only with a role and keyboard focus; the fix is a real <button>. */
export function isInaccessibleClickableDiv(tag: string): boolean {
  return /\bonClick\s*=/.test(tag) && !(/\brole\s*=/.test(tag) && /\btabIndex\s*=/.test(tag));
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split('\n').length;
}

export function auditWcagButtons(repoRoot: string, rootDir: string): AuditWcagButtonsResult {
  const scanRoot = resolveInside(repoRoot, rootDir);
  const files = listFiles(scanRoot, (name) => name.endsWith('.tsx'));
  const violations: AuditWcagButtonsResult['violations'] = [];

  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const tag of findDivOpeningTags(source)) {
      if (isInaccessibleClickableDiv(tag.text)) {
        violations.push({
          file: toPosix(path.relative(repoRoot, file)),
          line: lineOf(source, tag.start),
          snippet: tag.text.replace(/\s+/g, ' ').slice(0, 120),
        });
      }
    }
  }

  return { scannedFiles: files.length, violationCount: violations.length, violations };
}
