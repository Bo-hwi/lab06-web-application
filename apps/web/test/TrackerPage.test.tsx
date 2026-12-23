import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Root } from '../src/Root';
import { TrackerPage } from '../src/features/mandan/TrackerPage';
import { createFakeAuthClient, jsonResponse } from './fixtures';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TrackerPage', () => {
  it('shows the current losing streak from the fixtures', () => {
    render(<TrackerPage />);
    const streak = screen.getByRole('heading', { name: 'Current losing streak' }).parentElement;
    expect(streak?.textContent).toContain('4 consecutive losses');
  });

  it('labels the fixtures as fictional sample data', () => {
    render(<TrackerPage />);
    expect(screen.getByText('Fictional sample fixtures.')).toBeTruthy();
  });

  it('renders an accessible table and marks second-from-bottom with text, not only colour', () => {
    render(<TrackerPage />);
    const table = screen.getByRole('table', { name: /Standings after the latest matchday/ });
    const header = within(table).getByRole('rowheader', { name: /Man Dan FC/ });
    expect(header.textContent).toContain('(2nd from bottom)');
    const row = header.closest('tr');
    expect(row?.className).toContain('is-danger');
    expect(within(row as HTMLElement).getByText('Down 1')).toBeTruthy();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(9);
  });

  it('shows fan reaction stories', () => {
    render(<TrackerPage />);
    expect(screen.getByRole('heading', { name: 'Fan reactions' })).toBeTruthy();
    expect(screen.getAllByRole('button', { expanded: false }).length).toBeGreaterThanOrEqual(3);
  });
});

describe('routing', () => {
  it('navigates from the feed to the tracker with the main nav', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Root authClient={createFakeAuthClient().client} />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: '#JusticeForHimassTanVuu Evidence Feed' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Man Dan FC tracker' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Man Dan FC crisis tracker' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Man Dan FC tracker' }).getAttribute('aria-current')).toBe('page');
  });

  it('shows a not-found page for unknown paths', () => {
    render(
      <MemoryRouter initialEntries={['/nope']}>
        <Root authClient={createFakeAuthClient().client} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });
});
