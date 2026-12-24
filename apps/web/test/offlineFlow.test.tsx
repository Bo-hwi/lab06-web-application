import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { SessionProvider } from '../src/state/session';
import { EvidenceUploadForm } from '../src/components/EvidenceUploadForm';
import { createMemoryStore } from '../src/lib/offlineQueue';
import type { FeedAction } from '../src/state/feedReducer';
import { createFakeAuthClient, jsonResponse, makePost } from './fixtures';

/** XMLHttpRequest stand-in that answers the Cloudinary upload as soon as it is sent. */
class AutoXhr {
  static instances: AutoXhr[] = [];
  status = 0;
  responseText = '';
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    AutoXhr.instances.push(this);
  }

  open() {}

  send() {
    queueMicrotask(() => {
      this.status = 200;
      this.responseText = JSON.stringify({ secure_url: UPLOADED_URL });
      this.onload?.();
    });
  }
}

const UPLOADED_URL = 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/x.png';
const SIGNATURE = {
  cloudName: 'demo',
  apiKey: 'test-api-key',
  timestamp: 1797170000,
  folder: 'evidence-feed/uid-alice',
  allowedFormats: 'png',
  signature: 'abc123',
};

function pngFile(): File {
  return new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'evidence.png', { type: 'image/png' });
}

/** fetch() that is offline (TypeError, like a real browser) until `goOnline()` is called. */
function networkWithOutage() {
  let online = false;
  const savedPost = makePost({ mediaUrl: UPLOADED_URL, caption: 'Offline photo' });
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/api/v2/posts') && (init?.method ?? 'GET') === 'GET') return jsonResponse([]);
    if (!online) throw new TypeError('Failed to fetch');
    if (url.endsWith('/api/v2/media/sign')) return jsonResponse(SIGNATURE);
    if (url.endsWith('/api/v2/posts')) {
      const body = JSON.parse(String(init?.body)) as { clientRequestId: string };
      return jsonResponse({ ...savedPost, clientRequestId: body.clientRequestId }, 201);
    }
    return jsonResponse({ error: 'Not found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    fetchMock,
    goOnline: () => {
      online = true;
    },
  };
}

beforeEach(() => {
  AutoXhr.instances = [];
  vi.stubGlobal('XMLHttpRequest', AutoXhr);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('offline queue (bonus A1)', () => {
  it('saves a post made offline, shows "Pending sync", and sends it when the browser is back online', async () => {
    const network = networkWithOutage();
    const store = createMemoryStore();
    const user = userEvent.setup();
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });

    render(<SessionProvider authClient={fake.client}><App submissionStore={store} /></SessionProvider>);
    await screen.findByText('No evidence posts yet.');

    await user.upload(screen.getByLabelText(/Image \(JPEG, PNG or WebP/), pngFile());
    await user.type(screen.getByLabelText('Caption'), 'Offline photo');
    await user.click(screen.getByRole('button', { name: 'Post evidence' }));

    expect(await screen.findByText('Pending sync')).toBeTruthy();
    expect(await store.list()).toHaveLength(1);
    expect(AutoXhr.instances).toHaveLength(0);

    network.goOnline();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(screen.queryByText('Pending sync')).toBeNull());
    expect(screen.getByRole('img', { name: 'Offline photo' }).getAttribute('src')).toBe(UPLOADED_URL);
    expect(await store.list()).toEqual([]);
    expect(AutoXhr.instances).toHaveLength(1);
  });

  it('restores a failed post after a reload and lets the user discard it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    const store = createMemoryStore();
    await store.put({
      clientRequestId: 'req-failed',
      uid: 'uid-alice',
      caption: 'Refused photo',
      username: 'Alice',
      mimeType: 'image/png',
      bytes: new Uint8Array([1, 2, 3]).buffer,
      queuedAt: 1,
      reason: 'failed',
      error: 'Image upload failed with status 400',
    });
    const user = userEvent.setup();
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });

    render(<SessionProvider authClient={fake.client}><App submissionStore={store} /></SessionProvider>);

    expect(await screen.findByText('Not posted')).toBeTruthy();
    expect(screen.getByText('Image upload failed with status 400')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(screen.queryByText('Refused photo')).toBeNull());
    expect(await store.list()).toEqual([]);
  });
});

describe('double submit (bonus A1)', () => {
  it('two submits in the same tick send one request', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith('/api/v2/media/sign') ? jsonResponse(SIGNATURE) : jsonResponse(makePost(), 201),
    );
    vi.stubGlobal('fetch', fetchMock);
    const dispatch = vi.fn<(action: FeedAction) => void>();
    const user = userEvent.setup();
    const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });

    const { container } = render(
      <EvidenceUploadForm authClient={fake.client} uid="uid-alice" username="Alice" dispatch={dispatch} />,
    );
    await user.upload(screen.getByLabelText(/Image \(JPEG, PNG or WebP/), pngFile());
    await user.type(screen.getByLabelText('Caption'), 'Burst');

    const form = container.querySelector('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'OPTIMISTIC_CONFIRMED' })));
    const signCalls = fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/api/v2/media/sign'));
    expect(signCalls).toHaveLength(1);
    expect(dispatch.mock.calls.filter(([action]) => action.type === 'OPTIMISTIC_ADDED')).toHaveLength(1);
  });
});
