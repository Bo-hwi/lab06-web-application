import { describe, expect, it } from 'vitest';
import { scanEnvSecrets } from '../src/tools/scanEnvSecrets.js';
import { FAKE, makeRepo } from './helpers.js';

describe('scan_env_secrets', () => {
  it('reports nothing for a clean repository', () => {
    const root = makeRepo({ '.gitignore': '.env\n', 'src/app.ts': 'export const ok = 1;\n', '.env.example': 'API_KEY=\n' });
    expect(scanEnvSecrets(root, '.')).toMatchObject({ findingCount: 0, findings: [] });
  });

  it('detects planted secrets and masks them', () => {
    const root = makeRepo({
      '.gitignore': '.env\n',
      'src/config.ts': `export const firebase = '${FAKE.firebaseKey}';\nexport const db = '${FAKE.mongoUri}';\n`,
      'src/key.ts': `const pem = '${FAKE.privateKey}';\n`,
      'src/api.ts': `fetch('${FAKE.herokuUrl}/posts');\n`,
    });

    const result = scanEnvSecrets(root, '.');
    const rules = result.findings.map((finding) => finding.rule).sort();

    expect(rules).toEqual(['dead-heroku-url', 'firebase-api-key', 'mongodb-credentials', 'private-key-block']);
    expect(result.findings.find((f) => f.rule === 'firebase-api-key')).toMatchObject({ file: 'src/config.ts', line: 1, preview: 'AIza…' });
    expect(JSON.stringify(result)).not.toContain(FAKE.firebaseKey);
    expect(JSON.stringify(result)).not.toContain('hunter2');
  });

  it('flags a .env file that git does not ignore, but not an ignored one', () => {
    const root = makeRepo({ '.gitignore': 'apps/api/.env\n', 'apps/api/.env': 'SECRET=x\n', 'apps/web/.env': 'VITE_X=y\n' });

    const result = scanEnvSecrets(root, '.');

    expect(result.findings).toEqual([{ file: 'apps/web/.env', line: 0, rule: 'env-file-not-ignored', preview: '.env' }]);
  });

  it('skips node_modules and dist', () => {
    const root = makeRepo({
      'node_modules/pkg/index.js': `const k = '${FAKE.firebaseKey}';\n`,
      'dist/bundle.js': `const k = '${FAKE.firebaseKey}';\n`,
    });
    expect(scanEnvSecrets(root, '.').findingCount).toBe(0);
  });

  it('refuses a rootDir outside the repository', () => {
    const root = makeRepo({});
    expect(() => scanEnvSecrets(root, '../..')).toThrow(/outside the allowed directory/);
  });
});
