import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { proposeA11yPatch, rewriteClickableDivs } from '../src/tools/proposeA11yPatch.js';
import { CLICKABLE_DIV_COMPONENT, makeRepo } from './helpers.js';

const FILE = 'apps/web/src/Options.tsx';

describe('propose_a11y_patch', () => {
  it('turns the clickable div and its matching closing tag into a button, leaving the outer div alone', () => {
    const { output, replaced } = rewriteClickableDivs(CLICKABLE_DIV_COMPONENT);
    expect(replaced).toBe(1);
    expect(output).toContain('<button type="button" className="post__option" onClick={() => onShare()}>');
    expect(output).toContain('      </button>\n      <button type="button">Like</button>\n    </div>');
  });

  it('writes a patch that git can apply, and never touches the source file', () => {
    const root = makeRepo({ [FILE]: CLICKABLE_DIV_COMPONENT });

    const result = proposeA11yPatch(root, FILE, new Date('2026-12-13T12:00:00Z'));

    expect(result.patchPath).toBe('.agent-patches/2026-12-13T12-00-00-000Z-Options.tsx.patch');
    expect(readFileSync(path.join(root, FILE), 'utf8')).toBe(CLICKABLE_DIV_COMPONENT);
    expect(() => execFileSync('git', ['apply', '--check', result.patchPath], { cwd: root })).not.toThrow();

    execFileSync('git', ['apply', result.patchPath], { cwd: root });
    expect(readFileSync(path.join(root, FILE), 'utf8')).toContain('<button type="button" className="post__option"');
  });

  it.each(['../../.env', 'apps/api/src/index.ts', 'apps/web/src/../../../secrets.tsx'])('refuses %s', (filePath) => {
    const root = makeRepo({ [FILE]: CLICKABLE_DIV_COMPONENT, 'apps/api/src/index.ts': 'x' });
    expect(() => proposeA11yPatch(root, filePath)).toThrow();
    expect(existsSync(path.join(root, '.agent-patches'))).toBe(false);
  });

  it('reports when there is nothing to fix', () => {
    const root = makeRepo({ 'apps/web/src/Ok.tsx': 'export const Ok = () => <button type="button">ok</button>;\n' });
    expect(() => proposeA11yPatch(root, 'apps/web/src/Ok.tsx')).toThrow(/No clickable <div>/);
  });
});
