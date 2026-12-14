import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoriesStrip } from '../src/components/StoriesStrip';
import { stories } from '../src/data/stories';

afterEach(cleanup);

describe('StoriesStrip', () => {
  it('labels sample stories and links real ones to their source', async () => {
    const user = userEvent.setup();
    render(<StoriesStrip title="Case timeline" stories={stories} />);

    expect(screen.getByRole('heading', { name: 'Case timeline' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /SAMPLE - Community thread/ })).toBeTruthy();

    const chip = screen.getByRole('button', { name: /Bans announced/ });
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    await user.click(chip);
    expect(chip.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('link', { name: 'Source' }).getAttribute('href')).toBe(
      'https://www.invenglobal.com/articles/26456',
    );

    await user.click(chip);
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: 'Source' })).toBeNull();
  });
});