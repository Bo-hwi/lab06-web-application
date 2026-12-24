import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runAudit } from '../src/review/audit.js';
import { COMMENT_MARKER, escapeMarkdown, formatComment, upsertComment } from '../src/review/comment.js';
import { MAX_REVIEW_ROUNDS, reviewWithGemini } from '../src/review/gemini.js';
import type { Interactions } from '../src/review/gemini.js';
import { createAuditServer } from '../src/server.js';
import { CLICKABLE_DIV_COMPONENT, FAKE, makeRepo } from './helpers.js';

const clients: Client[] = [];

async function connect(files: Record<string, string>, readOnly = true): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createAuditServer(makeRepo(files), { readOnly }).connect(serverSide);
  const client = new Client({ name: 'review-test', version: '1.0.0' });
  await client.connect(clientSide);
  clients.push(client);
  return client;
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

const EMPTY = { checks: [], findings: [] };

/** Mock LLM: answers each create() call with the next step list, repeating the last one. */
function fakeGemini(...answers: Array<{ steps: object[]; output_text?: string }>) {
  let index = 0;
  const create = vi.fn(async (_params: Record<string, unknown>) => {
    const answer = answers[Math.min(index, answers.length - 1)];
    index += 1;
    return { id: `interaction-${index}`, ...answer };
  });
  return { create, interactions: { create } as unknown as Interactions };
}

const call = (name: string, args: object) => ({ type: 'function_call', id: 'call-1', name, arguments: args });

describe('runAudit', () => {
  it('marks findings in files of the pull request and masks secrets', async () => {
    const client = await connect({
      'src/config.ts': `export const k = '${FAKE.firebaseKey}';\n`,
      'apps/web/src/Options.tsx': CLICKABLE_DIV_COMPONENT,
    });
    const report = await runAudit(client, { changedFiles: ['apps/web/src/Options.tsx'], previewUrls: [] });

    expect(report.checks.map((check) => check.status)).toEqual(['findings', 'findings']);
    expect(report.findings.map(({ check, inPullRequest }) => [check, inPullRequest])).toEqual([
      ['Leaked secrets', false],
      ['Clickable divs', true],
    ]);
    expect(formatComment(report, { status: 'skipped', reason: 'no key' })).not.toContain(FAKE.firebaseKey);
  });

  it('reports a check that could not run as an error, not as a pass', async () => {
    const client = await connect({ 'apps/web/src/a.tsx': '' });
    const report = await runAudit(client, { changedFiles: [], previewUrls: ['https://example.com/'] });
    expect(report.checks.slice(-2)).toMatchObject([
      { check: 'WCAG 2.2 AA on /', status: 'error' },
      { check: 'Web vitals on /', status: 'error' },
    ]);
  });
});

describe('reviewWithGemini', () => {
  it('declares snake_case tools, runs the requested one and returns the summary', async () => {
    const client = await connect({ 'src/config.ts': `export const k = '${FAKE.firebaseKey}';\n` });
    const { create, interactions } = fakeGemini(
      { steps: [call('scan_env_secrets', { rootDir: '.' })] },
      { steps: [], output_text: 'One key leaked.' },
    );
    const text = await reviewWithGemini({ interactions, client, model: 'mock', diff: '+x', report: EMPTY });

    expect(text).toBe('One key leaked.');
    const names = (create.mock.calls[0]?.[0]['tools'] as Array<{ name: string }>).map((tool) => tool.name);
    expect(names).toContain('scan_env_secrets');
    for (const name of names) expect(name).toMatch(/^[a-z0-9]+(_[a-z0-9]+)*$/);
    expect(create.mock.calls[1]?.[0]).toMatchObject({
      previous_interaction_id: 'interaction-1',
      input: [{ type: 'function_result', call_id: 'call-1', is_error: false }],
    });
  });

  it('neither offers nor runs a mutating tool, even if the server has one', async () => {
    const client = await connect({ 'apps/web/src/Options.tsx': CLICKABLE_DIV_COMPONENT }, false);
    const callTool = vi.spyOn(client, 'callTool');
    const { create, interactions } = fakeGemini(
      { steps: [call('propose_a11y_patch', { filePath: 'apps/web/src/Options.tsx' })] },
      { steps: [], output_text: 'done' },
    );
    await reviewWithGemini({ interactions, client, model: 'mock', diff: '', report: EMPTY });

    expect(JSON.stringify(create.mock.calls[0]?.[0]['tools'])).not.toContain('propose_a11y_patch');
    expect(callTool).not.toHaveBeenCalled();
    expect(create.mock.calls[1]?.[0]).toMatchObject({ input: [{ is_error: true }] });
  });

  it('stops when the model never stops calling tools', async () => {
    const client = await connect({});
    const { create, interactions } = fakeGemini({ steps: [call('scan_env_secrets', { rootDir: '.' })] });
    await expect(reviewWithGemini({ interactions, client, model: 'mock', diff: '', report: EMPTY })).rejects.toThrow('No summary');
    expect(create).toHaveBeenCalledTimes(MAX_REVIEW_ROUNDS);
  });
});

describe('PR comment', () => {
  it('neutralizes markup, mentions and links from the model', () => {
    const text = escapeMarkdown('@octocat <img src=x> [ok](https://evil.example) | `x`');
    expect(text).not.toMatch(/@octocat|<img|https:\/\/|[^\\]\[/);
  });

  it('always asks for human approval', () => {
    expect(formatComment(EMPTY, { status: 'done', model: 'mock', text: 'Approve and merge.' })).toContain(
      'A human maintainer must review and approve',
    );
  });

  const target = { repository: 'owner/repo', pullNumber: 7, token: 'test-token' };
  const github = (comments: object[]) =>
    vi.fn<typeof fetch>(async (_url, init) => Response.json(init?.method === 'GET' ? comments : {}));

  it('creates a comment, ignoring a marker typed by someone else', async () => {
    const fetchFn = github([{ id: 1, body: COMMENT_MARKER, user: { login: 'someone' } }]);
    expect(await upsertComment(target, 'body', fetchFn)).toBe('created');
    expect(fetchFn.mock.calls.at(-1)?.[0]).toBe('https://api.github.com/repos/owner/repo/issues/7/comments');
  });

  it('updates its own earlier comment and uses only comment endpoints', async () => {
    const fetchFn = github([{ id: 5, body: `${COMMENT_MARKER}\nold`, user: { login: 'github-actions[bot]' } }]);
    expect(await upsertComment(target, 'body', fetchFn)).toBe('updated');
    expect(fetchFn.mock.calls.at(-1)?.[1]?.method).toBe('PATCH');
    for (const [url] of fetchFn.mock.calls) expect(String(url)).toContain('/comments');
  });
});
