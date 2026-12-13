import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { auditWcagButtons, findDivOpeningTags, isInaccessibleClickableDiv } from '../src/tools/auditWcagButtons.js';
import { CLICKABLE_DIV_COMPONENT, makeRepo } from './helpers.js';

describe('audit_wcag_buttons', () => {
  it('reads a full opening tag even when an arrow function contains ">"', () => {
    const [, inner] = findDivOpeningTags(CLICKABLE_DIV_COMPONENT);
    expect(inner?.text).toBe('<div className="post__option" onClick={() => onShare()}>');
  });

  it.each([
    ['<div onClick={go}>', true],
    ['<div role="button" onClick={go}>', true],
    ['<div role="button" tabIndex={0} onClick={go}>', false],
    ['<div className="x">', false],
  ])('%s → inaccessible: %s', (tag, expected) => {
    expect(isInaccessibleClickableDiv(tag)).toBe(expected);
  });

  it('reports file and line of each clickable div', () => {
    const root = makeRepo({ 'apps/web/src/Options.tsx': CLICKABLE_DIV_COMPONENT, 'apps/web/src/Ok.tsx': 'export const Ok = () => <button type="button">ok</button>;\n' });

    const result = auditWcagButtons(root, 'apps/web/src');

    expect(result.scannedFiles).toBe(2);
    expect(result.violations).toEqual([
      { file: 'apps/web/src/Options.tsx', line: 4, snippet: '<div className="post__option" onClick={() => onShare()}>' },
    ]);
  });

  it('passes on the real web app', () => {
    const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
    expect(auditWcagButtons(repoRoot, 'apps/web/src').violationCount).toBe(0);
  });
});
