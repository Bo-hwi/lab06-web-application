import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PostStream } from '../src/components/PostStream';
import { makePost } from './support/posts';

afterEach(cleanup);

describe('PostStream', () => {
  it('shows an empty state', () => {
    render(<PostStream posts={[]} />);
    expect(screen.getByText('No evidence posts yet.')).toBeTruthy();
  });

  it('renders one list item per post in order, with no key warning (setup fails on console.error)', () => {
    const posts = [makePost({ caption: 'SAMPLE first' }), makePost({ caption: 'SAMPLE second' })];
    render(<PostStream posts={posts} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('SAMPLE first');
  });

  it('keeps card state attached to the same post when a new post is prepended (stable _id keys)', async () => {
    const user = userEvent.setup();
    const older = makePost({ username: 'Older' });
    const { rerender } = render(<PostStream posts={[older]} />);
    await user.click(screen.getByRole('button', { name: 'Like evidence from Older' }));

    rerender(<PostStream posts={[makePost({ username: 'Newer' }), older]} />);

    expect(screen.getByRole('button', { name: 'Unlike evidence from Older', pressed: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Like evidence from Newer', pressed: false })).toBeTruthy();
  });
});