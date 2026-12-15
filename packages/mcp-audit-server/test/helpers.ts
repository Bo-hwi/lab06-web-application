import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Creates a throwaway git repository with the given files. */
export function makeRepo(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-audit-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

/** Fake, recognisable secrets built at runtime, so this file never contains a literal key. */
export const FAKE = {
  googleKey: `AIza${'B'.repeat(35)}`,
  awsKeyId: `AKIA${'X'.repeat(16)}`,
  privateKey: ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
  mongoUri: ['mongodb+srv://', 'admin:hunter2', '@cluster0.example.net/db'].join(''),
  secretAssignment: ['CLOUDINARY_API_SECRET', "= 'fakeFAKEfake1234'"].join(' '),
};

/** Legacy post options from slide 8: a clickable div and an icon-only button. */
export const LEGACY_COMPONENT = `export function Options({ onShare }: { onShare: () => void }) {
  return (
    <div className="post__options">
      <div className="post__option" onClick={() => onShare()}>
        <span>Share</span>
      </div>
      <button type="button" onClick={() => onShare()}>
        <svg aria-hidden="true" />
      </button>
      <button type="button">Like</button>
    </div>
  );
}
`;

export const ACCESSIBLE_COMPONENT = `export function Options({ onShare, liked }: { onShare: () => void; liked: boolean }) {
  return (
    <div className="post__options">
      <button type="button" aria-pressed={liked} aria-label="Like evidence">
        <svg aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onShare()}>{liked ? 'Shared' : 'Share'}</button>
      <div role="button" tabIndex={0} onClick={() => onShare()} onKeyDown={() => onShare()}>Legacy but keyboard-safe</div>
    </div>
  );
}
`;
