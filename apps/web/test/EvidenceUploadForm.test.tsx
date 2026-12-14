import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceUploadForm } from '../src/components/EvidenceUploadForm';
import type { FeedAction } from '../src/state/feedReducer';
import { createFakeAuthClient } from './support/fakeAuth';
import { FakeXhr } from './support/fakeXhr';
import { jsonResponse, makePost } from './support/posts';

const SIGNATURE = {
  cloudName: 'demo',
  apiKey: 'test-api-key',
  timestamp: 1797170000,
  folder: 'evidence-feed/uid-alice',
  allowedFormats: 'png',
  signature: 'abc123',
};
const UPLOADED_URL = 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/x.png';

function imageFile(bytes: number, type = 'image/png', name = 'evidence.png') {
  return new File([new Uint8Array(bytes)], name, { type });
}

function setup(options: { signStatus?: number; token?: string | null } = {}) {
  const user = userEvent.setup({ applyAccept: false });
  const dispatch = vi.fn<(action: FeedAction) => void>();
  const auth = createFakeAuthClient({ uid: 'uid-alice', displayName: 'Alice' });
  vi.mocked(auth.client.getIdToken).mockResolvedValue(options.token === undefined ? 'token-alice' : options.token);
  const savedPost = makePost({ mediaUrl: UPLOADED_URL, caption: 'SAMPLE scoreboard' });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/api/v2/media/sign')) {
      return options.signStatus ? jsonResponse({ error: 'Invalid or expired token' }, options.signStatus) : jsonResponse(SIGNATURE);
    }
    if (url.endsWith('/api/v2/posts')) return jsonResponse(savedPost, 201);
    return jsonResponse({ error: 'Not found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('XMLHttpRequest', FakeXhr);

  render(<EvidenceUploadForm authClient={auth.client} signedIn dispatch={dispatch} />);

  async function fillAndSubmit(file = imageFile(2048), caption = 'SAMPLE scoreboard') {
    await user.upload(screen.getByLabelText(/Image/), file);
    if (caption) await user.type(screen.getByLabelText('Caption'), caption);
    await user.click(screen.getByRole('button', { name: 'Post evidence' }));
  }

  return { fetchMock, dispatch, savedPost, fillAndSubmit };
}

beforeEach(() => {
  FakeXhr.instances = [];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('EvidenceUploadForm (Sprint 2 signed direct upload)', () => {
  it('is disabled until the user signs in', () => {
    render(<EvidenceUploadForm authClient={createFakeAuthClient().client} signedIn={false} dispatch={vi.fn()} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Post evidence' }).disabled).toBe(true);
  });

  it('blocks a 6 MB image before any network request', async () => {
    const { fetchMock, fillAndSubmit } = setup();
    await fillAndSubmit(imageFile(6 * 1024 * 1024));

    expect(screen.getByRole('alert').textContent).toBe('The image must be 5 MB or smaller.');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it('blocks a non-image type before any network request', async () => {
    const { fetchMock, fillAndSubmit } = setup();
    await fillAndSubmit(imageFile(10, 'application/pdf', 'evidence.pdf'));

    expect(screen.getByRole('alert').textContent).toBe('Only JPEG, PNG or WebP images are allowed.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the user to sign in when there is no ID token', async () => {
    const { fetchMock, fillAndSubmit } = setup({ token: null });
    await fillAndSubmit();

    expect(screen.getByRole('alert').textContent).toBe('Sign in to post evidence.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a readable error when the sign route answers 401, and never contacts Cloudinary', async () => {
    const { fillAndSubmit } = setup({ signStatus: 401 });
    await fillAndSubmit();

    expect((await screen.findByRole('alert')).textContent).toBe('Your session has expired. Sign in again to post.');
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it('signs with a Bearer token, uploads to Cloudinary with progress, then saves the CDN URL', async () => {
    const { fetchMock, dispatch, savedPost, fillAndSubmit } = setup();
    await fillAndSubmit();

    const [signUrl, signInit] = fetchMock.mock.calls[0] ?? [];
    expect(String(signUrl)).toMatch(/\/api\/v2\/media\/sign$/);
    expect(new Headers(signInit?.headers).get('Authorization')).toBe('Bearer token-alice');
    expect(JSON.parse(String(signInit?.body))).toEqual({ mimeType: 'image/png', size: 2048 });

    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    const xhr = FakeXhr.latest();
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    const body = xhr.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('signature')).toBe('abc123');
    expect(body.get('folder')).toBe('evidence-feed/uid-alice');
    expect(body.get('api_key')).toBe('test-api-key');
    expect(body.has('api_secret')).toBe(false);

    act(() => xhr.emitProgress(512, 2048));
    expect(screen.getByRole('progressbar', { name: 'Upload progress' }).getAttribute('value')).toBe('25');
    expect(screen.getByRole('status').textContent).toBe('Uploading image: 25%');

    act(() => xhr.respond(200, { secure_url: UPLOADED_URL }));

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith({ type: 'POST_RECEIVED', post: savedPost }));
    const [postUrl, postInit] = fetchMock.mock.calls[1] ?? [];
    expect(String(postUrl)).toMatch(/\/api\/v2\/posts$/);
    expect(JSON.parse(String(postInit?.body))).toEqual({ caption: 'SAMPLE scoreboard', mediaUrl: UPLOADED_URL });
    expect(screen.getByRole('status').textContent).toBe('Evidence posted.');
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('reports a Cloudinary failure and does not save a post', async () => {
    const { fetchMock, dispatch, fillAndSubmit } = setup();
    await fillAndSubmit();
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));

    act(() => FakeXhr.latest().respond(400, { error: { message: 'Invalid Signature' } }));

    expect((await screen.findByRole('alert')).textContent).toBe('Image upload failed with status 400');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('reports a network error during the upload', async () => {
    const { fillAndSubmit } = setup();
    await fillAndSubmit();
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));

    act(() => FakeXhr.latest().failNetwork());

    expect((await screen.findByRole('alert')).textContent).toBe('Network error while uploading the image');
  });
});
