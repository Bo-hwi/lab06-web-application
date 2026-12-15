/**
 * CLI (not MCP): runs both Sprint 3 audits against this repository and prints a summary.
 * Exit code 1 when anything is found, so it can gate CI or a pre-commit hook.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditWcagButtons } from './tools/auditWcagButtons.js';
import { checkEnvLeaks } from './tools/checkEnvLeaks.js';

const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const leaks = checkEnvLeaks(repoRoot, '.');
const wcag = auditWcagButtons(repoRoot, 'apps/web/src');

console.log(`check_env_leaks: scanned ${leaks.scannedFiles} files, ${leaks.findingCount} finding(s)`);
for (const f of leaks.findings) console.log(`  ${f.file}:${f.line} ${f.rule} ${f.preview}`);
console.log(`audit_wcag_buttons: scanned ${wcag.scannedFiles} files, ${wcag.findingCount} finding(s)`);
for (const f of wcag.findings) console.log(`  ${f.file}:${f.line} ${f.rule} ${f.snippet}`);

process.exitCode = leaks.findingCount + wcag.findingCount > 0 ? 1 : 0;
