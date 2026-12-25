import type { AuditReport } from './audit.js';

export const COMMENT_MARKER = '<!-- mcp-pr-review -->';
const MAX_ROWS = 50;
const MAX_SUMMARY_CHARS = 6_000;

/** Text from the repository or the model: no HTML, no links or images, no @mentions, no table breaks. */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/@/g, '@\u200b')
    .replace(/https?:\/\//gi, (scheme) => scheme.replace(':', '&#58;'))
    .replace(/[\\`|[\]!]/g, (ch) => `\\${ch}`);
}

const cell = (text: string) => escapeMarkdown(text.replace(/\s+/g, ' ').trim().slice(0, 200));

const ICON = { ok: '✅ ok', findings: '⚠️ findings', error: '❌ did not run' } as const;

export type AiSummary = { status: 'done'; model: string; text: string } | { status: 'skipped' | 'failed'; reason: string };

export function formatComment(report: AuditReport, ai: AiSummary): string {
  const lines = [
    COMMENT_MARKER,
    '## Automated PR review',
    '',
    '| Check | Result | Details |',
    '|-------|--------|---------|',
    ...report.checks.map((check) => `| ${cell(check.check)} | ${ICON[check.status]} | ${cell(check.summary)} |`),
  ];

  if (report.findings.length > 0) {
    // Findings in files of this pull request first.
    const sorted = [...report.findings].sort((a, b) => Number(b.inPullRequest) - Number(a.inPullRequest));
    lines.push('', '| In this PR | Check | Location | Finding |', '|------------|-------|----------|---------|');
    for (const finding of sorted.slice(0, MAX_ROWS)) {
      lines.push(
        `| ${finding.inPullRequest ? '**yes**' : 'no'} | ${cell(finding.check)} | ${cell(finding.location)} | ${cell(finding.detail)} |`,
      );
    }
    if (sorted.length > MAX_ROWS) lines.push('', `${sorted.length - MAX_ROWS} more findings are not shown.`);
  }

  lines.push('', '### AI summary', '');
  if (ai.status === 'done') {
    lines.push(escapeMarkdown(ai.text.slice(0, MAX_SUMMARY_CHARS)), '', `_Written by ${escapeMarkdown(ai.model)}; may be wrong._`);
  } else {
    lines.push(`_${ai.status === 'skipped' ? 'Skipped' : 'Failed'}: ${escapeMarkdown(ai.reason)}_`);
  }
  lines.push('', '**A human maintainer must review and approve this pull request.** This bot only comments.');
  return lines.join('\n');
}

export interface GitHubTarget {
  /** owner/name */
  repository: string;
  pullNumber: number;
  token: string;
}

/** Creates the review comment, or updates the one from an earlier run. */
export async function upsertComment(target: GitHubTarget, body: string, fetchFn: typeof fetch = fetch): Promise<'created' | 'updated'> {
  const api = `https://api.github.com/repos/${target.repository}/issues`;
  const call = async (url: string, method: string, payload?: object): Promise<unknown> => {
    const res = await fetchFn(url, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${target.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!res.ok) throw new Error(`GitHub ${method} ${new URL(url).pathname} failed with status ${res.status}`);
    return res.json();
  };

  for (let page = 1; page <= 10; page += 1) {
    const comments = (await call(`${api}/${target.pullNumber}/comments?per_page=100&page=${page}`, 'GET')) as Array<{
      id: number;
      body?: string;
      user?: { login?: string };
    }>;
    // Only the bot's own comment: anyone can type the marker.
    const mine = comments.find((item) => item.user?.login === 'github-actions[bot]' && item.body?.startsWith(COMMENT_MARKER));
    if (mine) {
      await call(`${api}/comments/${mine.id}`, 'PATCH', { body });
      return 'updated';
    }
    if (comments.length < 100) break;
  }
  await call(`${api}/${target.pullNumber}/comments`, 'POST', { body });
  return 'created';
}
