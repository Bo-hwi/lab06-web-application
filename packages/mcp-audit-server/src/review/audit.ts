import type { Client } from '@modelcontextprotocol/client';
import { AuditWcagButtonsOutput } from '../tools/auditWcagButtons.js';
import { AuditWcagRouteOutput } from '../tools/auditWcagRoute.js';
import { INP_GOOD_MS, LCP_GOOD_MS, MeasureWebVitalsOutput } from '../tools/measureWebVitals.js';
import { ScanEnvSecretsOutput } from '../tools/scanEnvSecrets.js';

export interface Finding {
  check: string;
  location: string;
  detail: string;
  /** The file is part of this pull request. */
  inPullRequest: boolean;
}

export interface CheckResult {
  check: string;
  status: 'ok' | 'findings' | 'error';
  summary: string;
}

export interface AuditReport {
  checks: CheckResult[];
  findings: Finding[];
}

async function callTool(client: Client, name: string, args: Record<string, unknown>): Promise<unknown> {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw new Error(JSON.stringify(result.content).slice(0, 300));
  return result.structuredContent;
}

/** Runs the read-only tools directly. The table in the PR comment comes from here, never from the model. */
export async function runAudit(
  client: Client,
  options: { changedFiles: readonly string[]; previewUrls: readonly string[] },
): Promise<AuditReport> {
  const changed = new Set(options.changedFiles);
  const report: AuditReport = { checks: [], findings: [] };

  async function check(name: string, run: () => Promise<{ scanned: string; findings: Finding[] }>) {
    try {
      const { scanned, findings } = await run();
      report.findings.push(...findings);
      report.checks.push({
        check: name,
        status: findings.length > 0 ? 'findings' : 'ok',
        summary: `${findings.length} finding(s), ${scanned}`,
      });
    } catch (err) {
      // A check that did not run must be visible as such, not look like a pass.
      report.checks.push({ check: name, status: 'error', summary: err instanceof Error ? err.message : 'failed' });
    }
  }

  await check('Leaked secrets', async () => {
    const { scannedFiles, findings } = ScanEnvSecretsOutput.parse(await callTool(client, 'scan_env_secrets', { rootDir: '.' }));
    return {
      scanned: `${scannedFiles} files`,
      findings: findings.map(({ file, line, rule, preview }) => ({
        check: 'Leaked secrets',
        location: `${file}:${line}`,
        detail: `${rule} (${preview})`,
        inPullRequest: changed.has(file),
      })),
    };
  });

  await check('Clickable divs', async () => {
    const { scannedFiles, violations } = AuditWcagButtonsOutput.parse(
      await callTool(client, 'audit_wcag_buttons', { rootDir: 'apps/web/src' }),
    );
    return {
      scanned: `${scannedFiles} files`,
      findings: violations.map(({ file, line, snippet }) => ({
        check: 'Clickable divs',
        location: `${file}:${line}`,
        detail: snippet,
        inPullRequest: changed.has(file),
      })),
    };
  });

  for (const url of options.previewUrls) {
    const { pathname } = new URL(url);
    await check(`WCAG 2.2 AA on ${pathname}`, async () => {
      const { violations } = AuditWcagRouteOutput.parse(await callTool(client, 'audit_wcag_route', { url }));
      return {
        scanned: 'axe-core on the preview build',
        findings: violations.map((violation) => ({
          check: 'WCAG 2.2 AA',
          location: pathname,
          detail: `${violation.id}: ${violation.help}`,
          inPullRequest: false,
        })),
      };
    });
    await check(`Web vitals on ${pathname}`, async () => {
      const { lcpMs, interactionMs } = MeasureWebVitalsOutput.parse(await callTool(client, 'measure_web_vitals', { url }));
      const slow = [
        ...(lcpMs > LCP_GOOD_MS ? [`LCP ${lcpMs} ms is above ${LCP_GOOD_MS} ms`] : []),
        ...(interactionMs > INP_GOOD_MS ? [`A key press took ${interactionMs} ms, above ${INP_GOOD_MS} ms`] : []),
      ];
      return {
        scanned: `LCP ${lcpMs} ms, key press ${interactionMs} ms (lab)`,
        findings: slow.map((detail) => ({ check: 'Web vitals', location: pathname, detail, inPullRequest: false })),
      };
    });
  }

  return report;
}
