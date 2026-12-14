import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { disabledAuthClient } from '../src/lib/authClient';
import { jsonResponse } from './support/posts';

// Keep the real Firebase SDK, Pusher socket and any local .env keys out of unit tests.
vi.mock('../src/lib/firebase', () => ({ createFirebaseAuthClient: () => disabledAuthClient }));
vi.mock('pusher-js', async () => ({ default: (await import('./support/fakePusher')).FakePusher }));

afterEach(() => {
  document.body.innerHTML = '';
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe('main.tsx entry', () => {
  it('throws a clear error when #root is missing', async () => {
    await expect(import('../src/main')).rejects.toThrow('Root container #root is missing from index.html');
  });

  it('mounts the app into #root with createRoot', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    document.body.innerHTML = '<div id="root"></div>';
    await act(async () => {
      await import('../src/main');
    });
    expect(document.querySelector('#root h1')?.textContent).toBe('#JusticeForHimassTanVuu Evidence Feed');
  });
});