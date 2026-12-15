import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resolveInside, toPosix } from '../paths.js';
import { listFiles } from '../walk.js';

export const AuditWcagButtonsInput = z.object({
  rootDir: z.string().default('apps/web/src').describe('Directory with .tsx components, relative to the repository root'),
});

export const WcagFindingSchema = z.object({
  file: z.string(),
  line: z.number().int().positive(),
  rule: z.enum(['clickable-div', 'unnamed-button']),
  snippet: z.string(),
});

export const AuditWcagButtonsOutput = z.object({
  scannedFiles: z.number().int().nonnegative(),
  findingCount: z.number().int().nonnegative(),
  findings: z.array(WcagFindingSchema),
});

export type AuditWcagButtonsResult = z.infer<typeof AuditWcagButtonsOutput>;
type WcagFinding = z.infer<typeof WcagFindingSchema>;

export interface JsxOpeningTag {
  start: number;
  end: number;
  text: string;
  selfClosing: boolean;
}

/** Finds `<tag ...>` opening tags, skipping `>` inside `{...}` expressions and quoted strings (e.g. `onClick={() => x}`). */
export function findOpeningTags(source: string, tagName: string): JsxOpeningTag[] {
  const tags: JsxOpeningTag[] = [];
  const opener = new RegExp(`<${tagName}(?=[\\s>/])`, 'g');
  for (const match of source.matchAll(opener)) {
    const start = match.index;
    let depth = 0;
    let quote: string | null = null;
    for (let i = start + tagName.length + 1; i < source.length; i += 1) {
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
        tags.push({ start, end: i + 1, text: source.slice(start, i + 1), selfClosing: source[i - 1] === '/' });
        break;
      }
    }
  }
  return tags;
}

/** WCAG 2.1.1 / 4.1.2: a clickable div needs a role, keyboard focus and a key handler; the real fix is <button>. */
export function isInaccessibleClickableDiv(tag: string): boolean {
  if (!/\bonClick\s*=/.test(tag)) return false;
  return !(/\brole\s*=/.test(tag) && /\btabIndex\s*=/.test(tag) && /\bonKey(?:Down|Up)\s*=/.test(tag));
}

const NAME_ATTRIBUTE = /\b(?:aria-label|aria-labelledby|title)\s*=/;

/** WCAG 4.1.2: a button needs an accessible name (text, an expression that renders text, or aria-label). */
export function isUnnamedButton(tag: JsxOpeningTag, source: string): boolean {
  if (NAME_ATTRIBUTE.test(tag.text)) return false;
  if (tag.selfClosing) return true;
  const close = source.indexOf('</button>', tag.end);
  const inner = close === -1 ? '' : source.slice(tag.end, close);
  // Images with alt text name the button; other markup (icons) does not.
  if (/<img\b[^>]*\balt\s*=\s*["'{][^"'}]+/.test(inner)) return false;
  const visible = inner.replace(/<[^>]*>/g, '').trim();
  return visible === '';
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split('\n').length;
}

function snippetOf(text: string): string {
  return text.replace(/\s+/g, ' ').slice(0, 120);
}

export function auditWcagButtons(repoRoot: string, rootDir: string): AuditWcagButtonsResult {
  const scanRoot = resolveInside(repoRoot, rootDir);
  const files = listFiles(scanRoot, (name) => name.endsWith('.tsx'));
  const findings: WcagFinding[] = [];

  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const relative = toPosix(path.relative(repoRoot, file));

    for (const tag of findOpeningTags(source, 'div')) {
      if (isInaccessibleClickableDiv(tag.text)) {
        findings.push({ file: relative, line: lineOf(source, tag.start), rule: 'clickable-div', snippet: snippetOf(tag.text) });
      }
    }
    for (const tag of findOpeningTags(source, 'button')) {
      if (isUnnamedButton(tag, source)) {
        findings.push({ file: relative, line: lineOf(source, tag.start), rule: 'unnamed-button', snippet: snippetOf(tag.text) });
      }
    }
  }

  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return { scannedFiles: files.length, findingCount: findings.length, findings };
}
