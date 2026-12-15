import { describe, expect, it } from 'vitest';
import { checkEnvLeaks } from '../src/tools/checkEnvLeaks.js';
import { FAKE, makeRepo } from './helpers.js';

describe('check_env_leaks', () => {
  it('reports nothing for a clean repository with an ignored .env', () => {
    const root = makeRepo({
      '.gitignore': '.env\n',
      '.env': `CLOUDINARY_API_SECRET=${'z'.repeat(20)}\n`,
      '.env.example': 'CLOUDINARY_API_SECRET=\n',
      'src/app.ts': 'export const ok = 1;\n',
    });
    expect(checkEnvLeaks(root, '.')).toMatchObject({ findingCount: 0, findings: [] });
  });

  it('detects every planted secret and masks the values', () => {
    const root = makeRepo({
      'src/config.ts': `export const g = '${FAKE.googleKey}';\nexport const db = '${FAKE.mongoUri}';\n`,
      'src/aws.ts': `const id = '${FAKE.awsKeyId}';\n`,
      'src/key.ts': `const pem = '${FAKE.privateKey}';\n`,
      'src/settings.ts': `export const ${FAKE.secretAssignment};\n`,
    });

    const result = checkEnvLeaks(root, '.');

    expect(result.findings.map((f) => f.rule).sort()).toEqual([
      'aws-access-key-id',
      'google-api-key',
      'hardcoded-secret-assignment',
      'mongodb-credentials',
      'private-key-block',
    ]);
    expect(result.findings.find((f) => f.rule === 'google-api-key')).toEqual({
      file: 'src/config.ts',
      line: 1,
      rule: 'google-api-key',
      preview: 'AIza...',
    });
    const json = JSON.stringify(result);
    expect(json).not.toContain(FAKE.googleKey);
    expect(json).not.toContain('hunter2');
    expect(json).not.toContain('fakeFAKEfake1234');
  });

  it('skips a line marked as a deliberate test fixture', () => {
    const root = makeRepo({ 'test/env.test.ts': `const fixture = { ${FAKE.secretAssignment} }; // check-env-leaks: allow\n` });
    expect(checkEnvLeaks(root, '.').findingCount).toBe(0);
  });

  it('flags a .env file that git does not ignore', () => {
    const root = makeRepo({ '.gitignore': 'apps/api/.env\n', 'apps/api/.env': 'SECRET=x\n', 'apps/web/.env': 'VITE_X=y\n' });
    expect(checkEnvLeaks(root, '.').findings).toEqual([
      { file: 'apps/web/.env', line: 0, rule: 'env-file-not-ignored', preview: '.env' },
    ]);
  });

  it('skips node_modules and dist', () => {
    const root = makeRepo({
      'node_modules/pkg/index.js': `const k = '${FAKE.googleKey}';\n`,
      'dist/bundle.js': `const k = '${FAKE.googleKey}';\n`,
    });
    expect(checkEnvLeaks(root, '.').findingCount).toBe(0);
  });

  it('refuses a rootDir outside the repository', () => {
    expect(() => checkEnvLeaks(makeRepo({}), '../..')).toThrow(/outside the allowed directory/);
  });
});
