import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PostStream } from '../src/components/PostStream';
import { makePost } from './fixtures';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PostStream', () => {
  it('renders one article per post with zero console errors (no missing-key warning)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const posts = [makePost(), makePost(), makePost()];

    render(<PostStream posts={posts} currentUid={null} pendingVerifyId={null} onVerify={() => {}} />);

    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('shows an empty state', () => {
    render(<PostStream posts={[]} currentUid={null} pendingVerifyId={null} onVerify={() => {}} />);
    expect(screen.getByText('No evidence posts yet.')).toBeTruthy();
  });
});
