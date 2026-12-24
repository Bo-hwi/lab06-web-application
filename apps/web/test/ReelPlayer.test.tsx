import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReelPlayer } from '../src/features/reels/ReelPlayer';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('Pause never starts a clip that scrolling has just paused', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  render(<ReelPlayer reel={{ id: 'r', title: 'SAMPLE reel', src: '/x.webm' }} />);
  // The label still says Pause while the element is already paused: the pause event has not arrived yet.
  fireEvent.play(screen.getByLabelText('SAMPLE reel, silent clip'));

  fireEvent.click(screen.getByRole('button', { name: 'Pause SAMPLE reel' }));

  expect(play).not.toHaveBeenCalled();
  expect(pause).toHaveBeenCalledTimes(1);
});
