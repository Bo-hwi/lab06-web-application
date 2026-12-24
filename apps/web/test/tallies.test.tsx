import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Root } from '../src/Root';
import { createFakeAuthClient, jsonResponse } from './fixtures';

const fake = vi.hoisted(() => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const disconnect = vi.fn();
  class FakePusher {
    subscribe = () => ({
      bind: (event: string, handler: (payload: unknown) => void) => handlers.set(event, handler),
      unbind_all: () => handlers.clear(),
    });
    unsubscribe = vi.fn();
    disconnect = disconnect;
  }
  return { handlers, disconnect, FakePusher };
});
vi.mock('pusher-js', () => ({ default: fake.FakePusher }));

const ALICE = { uid: 'uid-alice', displayName: 'Alice' };
const emit = (payload: unknown) => act(() => fake.handlers.get('tally-updated')?.(payload));

function renderAt(path: string, user: typeof ALICE | null = ALICE) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Root authClient={createFakeAuthClient(user).client} realtime={{ key: 'test-key', cluster: 'ap1' }} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fake.handlers.clear();
  fake.disconnect.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('petition on a dossier page', () => {
  it('signs once with the bearer token and shows the new count', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? jsonResponse({ key: 'petition', count: 8, counted: true }, 201)
        : jsonResponse({ key: 'petition', count: 7 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderAt('/dossier/himass');

    expect(await screen.findByText('7')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Sign the petition' }));

    expect(await screen.findByText('8')).toBeTruthy();
    expect(screen.getByText('Thank you, your signature is counted.')).toBeTruthy();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post?.[0]).toBe('/api/v2/petition/sign');
    expect(post?.[1]?.headers).toEqual({ Authorization: 'Bearer token-alice' });
  });

  it('sends nothing when signed out', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ key: 'petition', count: 7 }));
    vi.stubGlobal('fetch', fetchMock);
    renderAt('/dossier/himass', null);
    await screen.findByText('7');

    await userEvent.click(screen.getByRole('button', { name: 'Sign the petition' }));

    expect(await screen.findByText('Sign in to sign the petition.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('applies live counts, ignores late or invalid ones, and disconnects on unmount', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ key: 'petition', count: 7 })));
    const view = renderAt('/dossier/himass');
    await screen.findByText('7');

    emit({ key: 'petition', count: 9 });
    expect(screen.getByText('9')).toBeTruthy();
    emit({ key: 'petition', count: 8 });
    emit({ key: 'petition', count: -1 });
    emit(null);
    expect(screen.getByText('9')).toBeTruthy();

    view.unmount();
    expect(fake.disconnect).toHaveBeenCalledTimes(1);
  });

  it('says so when the count cannot be loaded, instead of showing 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'down' }, 500)));
    renderAt('/dossier/himass');
    expect(await screen.findByText('The signature count is unavailable.')).toBeTruthy();
  });
});

describe('dossier routing', () => {
  it('shows a not-found message with the dossier list for an unknown id', () => {
    renderAt('/dossier/nobody');
    expect(screen.getByRole('heading', { level: 1, name: 'Dossier not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'TanVuu' }).getAttribute('href')).toBe('/dossier/tanvuu');
  });
});

describe('matchday reactions', () => {
  it('loads the latest match, reacts, and updates live', async () => {
    const kinds = ['proud', 'gutted', 'angry', 'hopeful'];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? jsonResponse({ key: 'reaction:md-10:gutted', count: 6, counted: true }, 201)
        : jsonResponse(kinds.map((kind) => ({ key: `reaction:md-10:${kind}`, count: 5 }))),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderAt('/man-dan');

    await userEvent.click(await screen.findByRole('button', { name: /Gutted \(5\)/ }));
    expect(await screen.findByRole('button', { name: /Gutted \(6\)/ })).toBeTruthy();
    expect(fetchMock.mock.calls.at(-1)?.[1]?.body).toBe('{"kind":"gutted"}');

    emit({ key: 'reaction:md-10:proud', count: 12 });
    expect(screen.getByRole('button', { name: /Proud \(12\)/ })).toBeTruthy();
  });
});
