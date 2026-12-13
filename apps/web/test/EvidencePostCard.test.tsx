import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EvidencePostCard } from '../src/components/EvidencePostCard';
import { makePost } from './fixtures';

afterEach(cleanup);

describe('EvidencePostCard', () => {
  it('renders accessible media and a machine-readable timestamp', () => {
    const post = makePost({ caption: 'Match log screenshot' });
    render(<EvidencePostCard post={post} currentUid={null} verifyPending={false} onVerify={() => {}} />);

    const img = screen.getByRole('img', { name: 'Match log screenshot' });
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('width')).toBe('640');
    expect(img.getAttribute('height')).toBe('480');
    expect(screen.getByRole('article').querySelector('time')?.getAttribute('dateTime')).toBe(post.createdAt);
  });

  it('toggles aria-pressed on Like', async () => {
    const user = userEvent.setup();
    render(<EvidencePostCard post={makePost()} currentUid={null} verifyPending={false} onVerify={() => {}} />);

    const like = screen.getByRole('button', { name: 'Like' });
    expect(like.getAttribute('aria-pressed')).toBe('false');
    await user.click(like);
    expect(screen.getByRole('button', { name: 'Liked' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('derives Verify state from verifiedBy, not local state', () => {
    const post = makePost({ verifiedBy: ['uid-alice', 'uid-bob'] });
    render(<EvidencePostCard post={post} currentUid="uid-alice" verifyPending={false} onVerify={() => {}} />);

    const verify = screen.getByRole('button', { name: /Remove your verification \(2 verified\)/ });
    expect(verify.getAttribute('aria-pressed')).toBe('true');
  });

  it('disables Verify when signed out and calls onVerify when signed in', async () => {
    const user = userEvent.setup();
    const onVerify = vi.fn();
    const post = makePost();

    const { rerender } = render(
      <EvidencePostCard post={post} currentUid={null} verifyPending={false} onVerify={onVerify} />,
    );
    expect((screen.getByRole('button', { name: /Verify evidence/ }) as HTMLButtonElement).disabled).toBe(true);

    rerender(<EvidencePostCard post={post} currentUid="uid-bob" verifyPending={false} onVerify={onVerify} />);
    await user.click(screen.getByRole('button', { name: /Verify evidence/ }));
    expect(onVerify).toHaveBeenCalledWith(post);
  });
});
