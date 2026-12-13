import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { resolveInside, toPosix } from '../paths.js';
import { listFiles } from '../walk.js';

export const ScanEnvSecretsInput = z.object({
  rootDir: z.string().default('.').describe('Directory to scan, relative to the repository root'),
});

export const SecretFindingSchema = z.object({
  file: z.string(),
  line: z.number().int(),
  rule: z.string(),
  preview: z.string().describe('Masked: only the first 4 characters of the match are shown'),
});

export const ScanEnvSecretsOutput = z.object({
  scannedFiles: z.number().int(),
  findingCount: z.number().int(),
  findings: z.array(SecretFindingSchema),
});

export type ScanEnvSecretsResult = z.infer<typeof ScanEnvSecretsOutput>;
type SecretFinding = z.infer<typeof SecretFindingSchema>;

const RULES: ReadonlyArray<{ rule: string; pattern: RegExp }> = [
  { rule: 'firebase-api-key', pattern: /AIza[0-9A-Za-z_-]{35}/g },
  { rule: 'private-key-block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { rule: 'mongodb-credentials', pattern: /mongodb(?:\+srv)?:\/\/[^:\s/]+:[^@\s]+@/g },
  {
    rule: 'hardcoded-secret-assignment',
    pattern: /(?:CLOUDINARY_API_SECRET|PUSHER_SECRET|FIREBASE_PRIVATE_KEY)\s*[:=]\s*['"]?[A-Za-z0-9_\-/+]{8,}/g,
  },
  { rule: 'dead-heroku-url', pattern: /[a-z0-9-]+\.herokuapp\.com/g },
];

const SCANNED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.yml', '.yaml', '.html']);

function isEnvFile(name: string): boolean {
  return name === '.env' || name.startsWith('.env.');
}

function mask(value: string): string {
  return `${value.slice(0, 4)}…`;
}

/** Returns true when git ignores the file, false when it does not, null when git cannot tell (not a repo). */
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
 * Read-only scan for leaked credentials and un-ignored env files.
 * Real `.env` files that git ignores are expected to hold secrets and are not content-scanned.
 */
export function scanEnvSecrets(repoRoot: string, rootDir: string): ScanEnvSecretsResult {
  const scanRoot = resolveInside(repoRoot, rootDir);
  const files = listFiles(scanRoot, (name) => isEnvFile(name) || SCANNED_EXTENSIONS.has(path.extname(name)));
  const findings: SecretFinding[] = [];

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

    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((text, index) => {
      for (const { rule, pattern } of RULES) {
        for (const match of text.matchAll(pattern)) {
          findings.push({ file: relative, line: index + 1, rule, preview: mask(match[0]) });
        }
      }
    });
  }

  return { scannedFiles: files.length, findingCount: findings.length, findings };
}
