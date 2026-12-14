import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';

afterEach(() => {
  document.body.innerHTML = '';
  vi.resetModules();
});

describe('main.tsx entry', () => {
  it('throws a clear error when #root is missing', async () => {
    await expect(import('../src/main')).rejects.toThrow('Root container #root is missing from index.html');
  });

  it('mounts the app into #root with createRoot', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await act(async () => {
      await import('../src/main');
    });
    expect(document.querySelector('#root h1')?.textContent).toBe('Evidence Feed');
  });
});