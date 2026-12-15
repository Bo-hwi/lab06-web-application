import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resolveInside, toPosix } from '../paths.js';
import { listFiles } from '../walk.js';

export const CheckEnvLeaksInput = z.object({
  rootDir: z.string().default('.').describe('Directory to scan, relative to the repository root'),
});

export const LeakFindingSchema = z.object({
  file: z.string(),
  line: z.number().int().nonnegative(),
  rule: z.string(),
  preview: z.string().describe('Masked: only the first 4 characters of the match are shown'),
});

export const CheckEnvLeaksOutput = z.object({
  scannedFiles: z.number().int().nonnegative(),
  findingCount: z.number().int().nonnegative(),
  findings: z.array(LeakFindingSchema),
});

export type CheckEnvLeaksResult = z.infer<typeof CheckEnvLeaksOutput>;
type LeakFinding = z.infer<typeof LeakFindingSchema>;

const RULES: ReadonlyArray<{ rule: string; pattern: RegExp }> = [
  { rule: 'google-api-key', pattern: /AIza[0-9A-Za-z_-]{35}/g },
  { rule: 'aws-access-key-id', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { rule: 'private-key-block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { rule: 'mongodb-credentials', pattern: /mongodb(?:\+srv)?:\/\/[^:\s/]+:[^@\s]+@/g },
  { rule: 'cloudinary-url-credentials', pattern: /cloudinary:\/\/\d+:[A-Za-z0-9_-]+@/g },
  {
    rule: 'hardcoded-secret-assignment',
    pattern: /(?:CLOUDINARY_API_SECRET|PUSHER_SECRET|FIREBASE_PRIVATE_KEY|GEMINI_API_KEY|R2_SECRET_ACCESS_KEY)\s*[:=]\s*['"]?[A-Za-z0-9_\-/+]{8,}/g,
  },
];

/** Inline marker for deliberate fake secrets in tests (same idea as `gitleaks:allow`). */
export const ALLOW_MARKER = 'check-env-leaks: allow';

const SCANNED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.yml', '.yaml', '.html']);

function isEnvFile(name: string): boolean {
  return name === '.env' || name.startsWith('.env.');
}

/** Never return a full secret: the report itself must be safe to paste into a chat or a PR. */
function mask(value: string): string {
  return `${value.slice(0, 4)}...`;
}

/** true when git ignores the file, false when it does not, null when git cannot tell (not a repository). */
function isGitIgnored(repoRoot: string, file: string): boolean | null {
  try {
    execFileSync('git', ['check-ignore', '-q', file], { cwd: repoRoot, stdio: 'ignore' });
    return true;
  } catch (err) {
    const status = typeof err === 'object' && err !== null && 'status' in err ? err.status : null;
    return status === 1 ? false : null;
  }
}

/**
 * Read-only scan for hardcoded secrets and `.env` files that git would commit.
 * A git-ignored `.env` is expected to hold secrets, so its content is not reported.
 */
export function checkEnvLeaks(repoRoot: string, rootDir: string): CheckEnvLeaksResult {
  const scanRoot = resolveInside(repoRoot, rootDir);
  const files = listFiles(scanRoot, (name) => isEnvFile(name) || SCANNED_EXTENSIONS.has(path.extname(name)));
  const findings: LeakFinding[] = [];

  for (const file of files) {
    const relative = toPosix(path.relative(repoRoot, file));
    const name = path.basename(file);

    if (isEnvFile(name) && name !== '.env.example') {
      const ignored = isGitIgnored(repoRoot, file);
      if (ignored === false) {
        findings.push({ file: relative, line: 0, rule: 'env-file-not-ignored', preview: name });
      }
      if (ignored !== false) continue;
    }

    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .forEach((text, index) => {
        if (text.includes(ALLOW_MARKER)) return;
        for (const { rule, pattern } of RULES) {
          for (const match of text.matchAll(pattern)) {
            findings.push({ file: relative, line: index + 1, rule, preview: mask(match[0]) });
          }
        }
      });
  }

  return { scannedFiles: files.length, findingCount: findings.length, findings };
}
