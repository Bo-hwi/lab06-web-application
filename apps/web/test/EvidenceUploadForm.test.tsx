import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceUploadForm } from '../src/components/EvidenceUploadForm';
import type { FeedAction } from '../src/state/feedReducer';
import { createFakeAuthClient, jsonResponse, makePost } from './fixtures';

/** Minimal stand-in for XMLHttpRequest so tests can drive upload progress by hand. */
class FakeXhr {
  static instances: FakeXhr[] = [];
  method = '';
  url = '';
  body: unknown = null;
  requestHeaders: Record<string, string> = {};
  status = 0;
  responseText = '';
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    FakeXhr.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.requestHeaders[name] = value;
  }

  send(body: unknown) {
    this.body = body;
  }

  emitProgress(loaded: number, total: number) {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total } as ProgressEvent);
  }

  respond(status: number, body: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.onload?.();
  }
}

const SIGNATURE = {
  cloudName: 'demo',
  apiKey: 'test-api-key',
  timestamp: 1797170000,
  folder: 'evidence-feed/uid-alice',
  allowedFormats: 'png',
  signature: 'abc123',
};

const UPLOADED_URL = 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/x.png';

function pngFile(bytes = 1024): File {
  return new File([new Uint8Array(bytes)], 'evidence.png', { type: 'image/png' });
}

function setup(options: { signStatus?: number } = {}) {
  const user = userEvent.setup();
  const dispatch = vi.fn<(action: FeedAction) => void>();
  const fake = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });
  const savedPost = makePost({ mediaUrl: UPLOADED_URL, caption: 'Scoreboard photo' });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/api/v2/media/sign')) {
      return options.signStatus
        ? jsonResponse({ error: 'Invalid or expired token' }, options.signStatus)
        : jsonResponse(SIGNATURE);
    }
    if (url.endsWith('/api/v2/posts')) return jsonResponse(savedPost, 201);
    return jsonResponse({ error: 'Not found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);

  render(<EvidenceUploadForm authClient={fake.client} uid="uid-alice" username="Alice" dispatch={dispatch} />);

  async function fillAndSubmit(file: File, caption = 'Scoreboard photo') {
    await user.upload(screen.getByLabelText(/Image \(JPEG, PNG or WebP/), file);
    await user.type(screen.getByLabelText('Caption'), caption);
    await user.click(screen.getByRole('button', { name: 'Post evidence' }));
  }

  return { dispatch, fetchMock, savedPost, fillAndSubmit };
}

beforeEach(() => {
  FakeXhr.instances = [];
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('EvidenceUploadForm', () => {
  it('blocks a 6 MB file before any network request', async () => {
    const { dispatch, fetchMock, fillAndSubmit } = setup();

    await fillAndSubmit(pngFile(6 * 1024 * 1024));

    expect((await screen.findByRole('alert')).textContent).toMatch(/5 MB or smaller/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(FakeXhr.instances).toHaveLength(0);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('uploads directly to Cloudinary with native FormData, shows progress, then saves the post', async () => {
    const { dispatch, fetchMock, savedPost, fillAndSubmit } = setup();

    await fillAndSubmit(pngFile());

    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    const xhr = FakeXhr.instances[0]!;
    expect(xhr.url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');

    // Native FormData with the signed fields; no manual multipart Content-Type header.
    expect(xhr.body).toBeInstanceOf(FormData);
    const form = xhr.body as FormData;
    expect(form.get('file')).toBeInstanceOf(File);
    expect(form.get('signature')).toBe('abc123');
    expect(form.get('folder')).toBe('evidence-feed/uid-alice');
    expect(xhr.requestHeaders).toEqual({});

    xhr.emitProgress(50, 100);
    const progress = await screen.findByRole('progressbar', { name: 'Upload progress' });
    await waitFor(() => expect(progress.getAttribute('value')).toBe('50'));
    expect(screen.getByRole('status').textContent).toContain('50%');

    xhr.respond(200, { secure_url: UPLOADED_URL });

    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'OPTIMISTIC_CONFIRMED', post: savedPost })),
    );

    const postCall = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/v2/posts'));
    const body = JSON.parse(String((postCall?.[1] as RequestInit | undefined)?.body)) as Record<string, string>;
    expect(body['mediaUrl']).toBe(UPLOADED_URL);
    expect(body['clientRequestId']).toMatch(/^[0-9a-f-]{36}$/);

    const added = dispatch.mock.calls[0]?.[0];
    expect(added?.type).toBe('OPTIMISTIC_ADDED');
  });

  it('shows a 401 from the signing endpoint and marks the optimistic post as failed', async () => {
    const { dispatch, fillAndSubmit } = setup({ signStatus: 401 });

    await fillAndSubmit(pngFile());

    expect((await screen.findByRole('alert')).textContent).toBe('Invalid or expired token');
    expect(dispatch.mock.calls.map(([action]) => action.type)).toEqual(['OPTIMISTIC_ADDED', 'OPTIMISTIC_FAILED']);
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it('marks the post as failed when the Cloudinary upload fails', async () => {
    const { dispatch, fillAndSubmit } = setup();

    await fillAndSubmit(pngFile());
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    FakeXhr.instances[0]!.respond(400, { error: { message: 'Invalid signature' } });

    expect((await screen.findByRole('alert')).textContent).toMatch(/status 400/);
    expect(dispatch.mock.calls.at(-1)?.[0].type).toBe('OPTIMISTIC_FAILED');
  });

  it('disables the form when signed out', () => {
    vi.stubGlobal('fetch', vi.fn());
    const fake = createFakeAuthClient();
    render(<EvidenceUploadForm authClient={fake.client} uid={null} username={null} dispatch={vi.fn()} />);

    expect((screen.getByRole('button', { name: 'Post evidence' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Caption') as HTMLTextAreaElement).disabled).toBe(true);
  });
});
