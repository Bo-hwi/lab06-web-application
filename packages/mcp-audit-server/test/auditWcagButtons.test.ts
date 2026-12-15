import { describe, expect, it } from 'vitest';
import { auditWcagButtons, findOpeningTags, isInaccessibleClickableDiv } from '../src/tools/auditWcagButtons.js';
import { ACCESSIBLE_COMPONENT, LEGACY_COMPONENT, makeRepo } from './helpers.js';

describe('audit_wcag_buttons', () => {
  it('finds the clickable div and the icon-only button in the legacy component', () => {
    const root = makeRepo({ 'apps/web/src/Options.tsx': LEGACY_COMPONENT });

    const result = auditWcagButtons(root, 'apps/web/src');

    expect(result.scannedFiles).toBe(1);
    expect(result.findings.map(({ rule, line }) => ({ rule, line }))).toEqual([
      { rule: 'clickable-div', line: 4 },
      { rule: 'unnamed-button', line: 7 },
    ]);
    expect(result.findings[0]?.snippet).toContain('onClick');
  });

  it('accepts named buttons, aria-label icon buttons and a fully keyboard-enabled div', () => {
    const root = makeRepo({ 'apps/web/src/Options.tsx': ACCESSIBLE_COMPONENT });
    expect(auditWcagButtons(root, 'apps/web/src')).toMatchObject({ findingCount: 0, findings: [] });
  });

  it('requires role, tabIndex and a key handler on a clickable div', () => {
    expect(isInaccessibleClickableDiv('<div onClick={go}>')).toBe(true);
    expect(isInaccessibleClickableDiv('<div role="button" tabIndex={0} onClick={go}>')).toBe(true);
    expect(isInaccessibleClickableDiv('<div role="button" tabIndex={0} onClick={go} onKeyDown={go}>')).toBe(false);
    expect(isInaccessibleClickableDiv('<div className="card">')).toBe(false);
  });

  it('does not stop at > inside an arrow function', () => {
    const [tag] = findOpeningTags('<div onClick={() => a > b}>x</div>', 'div');
    expect(tag?.text).toBe('<div onClick={() => a > b}>');
  });

  it('flags a self-closing button without a name', () => {
    const root = makeRepo({ 'apps/web/src/Close.tsx': 'export const C = () => <button type="button" />;\n' });
    expect(auditWcagButtons(root, 'apps/web/src').findings).toMatchObject([{ rule: 'unnamed-button', line: 1 }]);
  });
});
