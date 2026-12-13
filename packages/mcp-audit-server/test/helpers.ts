import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Creates a throwaway git repository with the given files. Secrets are built at runtime so this file never contains one. */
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

export const FAKE = {
  firebaseKey: `AIza${'B'.repeat(35)}`,
  privateKey: ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
  mongoUri: ['mongodb+srv://', 'admin:hunter2', '@cluster0.example.net/db'].join(''),
  herokuUrl: ['https://lab-api', '.herokuapp.com'].join(''),
};

export const CLICKABLE_DIV_COMPONENT = `export function Options({ onShare }: { onShare: () => void }) {
  return (
    <div className="post__options">
      <div className="post__option" onClick={() => onShare()}>
        <span>Share</span>
      </div>
      <button type="button">Like</button>
    </div>
  );
}
`;
