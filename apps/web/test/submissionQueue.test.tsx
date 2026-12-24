import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { SessionProvider } from '../src/state/session';
import { useSubmissionQueue } from '../src/hooks/useSubmissionQueue';
import { createMemoryStore } from '../src/lib/offlineQueue';
import type { QueuedSubmission } from '../src/lib/offlineQueue';
import * as sender from '../src/lib/sendSubmission';
import type { FeedAction } from '../src/state/feedReducer';
import { createFakeAuthClient, jsonResponse, makePost } from './fixtures';

const queuedByAlice: QueuedSubmission = {
  clientRequestId: 'req-1',
  uid: 'uid-alice',
  username: 'Alice',
  caption: 'SAMPLE queued',
  mimeType: 'image/png',
  bytes: new Uint8Array([1]).buffer,
  queuedAt: 1,
  reason: 'offline',
};

function mockSender() {
  return vi.spyOn(sender, 'sendSubmission').mockImplementation(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return makePost();
  });
}

async function mountQueue(uid: string, items: QueuedSubmission[]) {
  const store = createMemoryStore();
  for (const item of items) await store.put(item);
  const dispatch = vi.fn<(action: FeedAction) => void>();
  const fake = createFakeAuthClient({ uid, displayName: uid });
  const { result } = renderHook(() => useSubmissionQueue(store, fake.client, dispatch, uid));
  return { store, dispatch, queue: result };
}

/** Long enough for every flush started on mount to finish. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('submission queue', () => {
  it('sends each queued post once when mounted with a signed-in user', async () => {
    const send = mockSender();
    const { store } = await mountQueue('uid-alice', [
      queuedByAlice,
      { ...queuedByAlice, clientRequestId: 'req-2', queuedAt: 2 },
    ]);
    await settle();

    expect(send.mock.calls.map(([input]) => input.clientRequestId)).toEqual(['req-1', 'req-2']);
    expect(await store.list()).toEqual([]);
  });

  it("never sends one user's queued post from another user's account", async () => {
    const send = mockSender();
    const { store, dispatch, queue } = await mountQueue('uid-bob', [queuedByAlice]);
    await settle();
    await act(() => queue.current.retry('req-1'));

    expect(send).not.toHaveBeenCalled();
    expect(await store.list()).toHaveLength(1);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'OPTIMISTIC_FAILED',
      clientRequestId: 'req-1',
      error: 'Sign in as Alice to send this post.',
    });
  });

  it('shows "Not posted" and keeps the form when the device cannot store an offline post', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/api/v2/posts')) return jsonResponse([]);
        throw new TypeError('Failed to fetch');
      }),
    );
    const store = createMemoryStore();
    vi.spyOn(store, 'put').mockRejectedValue(new DOMException('Quota exceeded', 'QuotaExceededError'));
    const user = userEvent.setup();
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });
    render(<SessionProvider authClient={fake.client}><App submissionStore={store} /></SessionProvider>);
    await screen.findByText('No evidence posts yet.');

    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'evidence.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Image \(JPEG, PNG or WebP/), file);
    await user.type(screen.getByLabelText('Caption'), 'Quota photo');
    await user.click(screen.getByRole('button', { name: 'Post evidence' }));

    await waitFor(() => expect(screen.getByText('Not posted')).toBeTruthy());
    expect(screen.queryByText('Posting…')).toBeNull();
    expect((screen.getByLabelText('Caption') as HTMLInputElement).value).toBe('Quota photo');
  });

  it('shows a waiting card even when the feed cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Bad gateway' }, 502)));
    const store = createMemoryStore();
    await store.put({ ...queuedByAlice, reason: 'failed', error: 'Refused' });
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });
    render(<SessionProvider authClient={fake.client}><App submissionStore={store} /></SessionProvider>);

    expect(await screen.findByText(/Could not load the feed/)).toBeTruthy();
    expect(await screen.findByText('Not posted')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('clears the offline message when the browser is back online', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/api/v2/posts')) return jsonResponse([]);
        throw new TypeError('Failed to fetch');
      }),
    );
    const user = userEvent.setup();
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });
    render(<SessionProvider authClient={fake.client}><App submissionStore={createMemoryStore()} /></SessionProvider>);
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'evidence.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Image \(JPEG, PNG or WebP/), file);
    await user.type(screen.getByLabelText('Caption'), 'SAMPLE');
    await user.click(screen.getByRole('button', { name: 'Post evidence' }));
    expect(await screen.findByText(/You are offline/)).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.queryByText(/You are offline/)).toBeNull());
  });
});
