import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EvidencePostCard } from '../src/components/EvidencePostCard';
import { makePost } from './support/posts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('EvidencePostCard (WCAG 2.2 AA actions)', () => {
  it('renders an <article> named by its author with an alt text image', () => {
    const post = makePost({ username: 'SAMPLE reporter', caption: 'SAMPLE scoreboard photo' });
    render(<EvidencePostCard post={post} />);
    expect(screen.getByRole('article', { name: 'SAMPLE reporter' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'SAMPLE scoreboard photo' })).toBeTruthy();
    expect(screen.getByText(/UTC$/).getAttribute('datetime')).toBe(post.createdAt);
  });

  it('exposes Like, Verify and Share as native buttons with aria-pressed and aria-label', () => {
    const { container } = render(<EvidencePostCard post={makePost({ username: 'Mod' })} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Like evidence from Mod',
      'Verify evidence from Mod',
      'Share evidence from Mod',
    ]);
    for (const button of buttons) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.getAttribute('type')).toBe('button');
      expect(button.getAttribute('aria-pressed')).toBe('false');
    }
    expect(container.querySelector('.post__option, [role="button"]:not(button)')).toBeNull();
  });

  it('toggles aria-pressed and the accessible name on Like and Verify, by mouse and keyboard', async () => {
    const user = userEvent.setup();
    render(<EvidencePostCard post={makePost({ username: 'Mod' })} />);

    await user.click(screen.getByRole('button', { name: 'Like evidence from Mod' }));
    expect(screen.getByRole('button', { name: 'Unlike evidence from Mod', pressed: true })).toBeTruthy();

    screen.getByRole('button', { name: 'Verify evidence from Mod' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Remove verification of evidence from Mod', pressed: true })).toBeTruthy();

    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Verify evidence from Mod', pressed: false })).toBeTruthy();
  });

  it('copies the media link on Share and reports it through aria-pressed', async () => {
    const user = userEvent.setup();
    const post = makePost({ username: 'Mod' });
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<EvidencePostCard post={post} />);

    await user.click(screen.getByRole('button', { name: 'Share evidence from Mod' }));

    expect(writeText).toHaveBeenCalledWith(post.mediaUrl);
    expect(await screen.findByRole('button', { name: 'Link copied for evidence from Mod', pressed: true })).toBeTruthy();
  });
});