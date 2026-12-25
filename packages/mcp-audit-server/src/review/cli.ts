/**
 * Reviews a pull request through the MCP HTTP endpoint and comments on it.
 * Without PR_NUMBER and GITHUB_TOKEN the comment is printed instead of posted (local dry run).
 *
 * BASE_REF         git ref to compare with (default origin/main)
 * PREVIEW_URLS     comma-separated localhost URLs of the running preview build
 * GEMINI_API_KEY   optional; without it the comment has no AI summary
 * QA_AGENT_MODEL   optional model id; it must exist on the v1 API (gemini-flash-latest is not found there)
 */
import { execFileSync } from 'node:child_process';
import { GoogleGenAI } from '@google/genai';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createHttpServer, listenLocal } from '../http.js';
import { runAudit } from './audit.js';
import type { AuditReport } from './audit.js';
import { formatComment, upsertComment } from './comment.js';
import type { AiSummary } from './comment.js';
import { reviewWithGemini } from './gemini.js';

const env = process.env;
const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...args: string[]) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

async function summarize(client: Client, report: AuditReport, range: string): Promise<AiSummary> {
  if (!env['GEMINI_API_KEY']) return { status: 'skipped', reason: 'GEMINI_API_KEY is not configured' };
  const model = env['QA_AGENT_MODEL'] || 'gemini-3.8-flash';
  try {
    const { interactions } = new GoogleGenAI({ apiKey: env['GEMINI_API_KEY'] });
    const diff = git('diff', range, '--', '.', ':(exclude)package-lock.json');
    return { status: 'done', model, text: await reviewWithGemini({ interactions, client, model, diff, report }) };
  } catch (err) {
    // Details go to the log only: an API error may quote the request.
    console.error('[pr-review] AI summary failed', err);
    return { status: 'failed', reason: 'the model call failed, see the workflow log' };
  }
}

const range = `${env['BASE_REF'] || 'origin/main'}...HEAD`;
const changedFiles = git('diff', '--name-only', range).split('\n').filter(Boolean);
const previewUrls = (env['PREVIEW_URLS'] ?? '').split(',').filter(Boolean);

const server = createHttpServer({ repoRoot });
const { port } = await listenLocal(server, 0);
const client = new Client({ name: 'pr-review', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
try {
  await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
  const report = await runAudit(client, { changedFiles, previewUrls });
  const comment = formatComment(report, await summarize(client, report, range));

  const { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: token, PR_NUMBER: pullNumber } = env;
  if (repository && token && pullNumber) {
    console.log(`Comment ${await upsertComment({ repository, token, pullNumber: Number(pullNumber) }, comment)}`);
  } else {
    console.log(comment);
  }
} finally {
  await client.close();
  server.close();
  server.closeAllConnections();
}
