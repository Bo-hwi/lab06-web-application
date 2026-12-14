import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceUploadForm } from '../src/components/EvidenceUploadForm';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function imageFile(bytes: number, type = 'image/png', name = 'evidence.png') {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe('EvidenceUploadForm (Sprint 1 shell)', () => {
  it('is disabled until the user signs in', () => {
    render(<EvidenceUploadForm signedIn={false} />);
    expect(screen.getByText('Sign in to submit evidence.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Check evidence' }).disabled).toBe(true);
  });

  it('rejects a 6 MB image before any network request', async () => {
    const user = userEvent.setup();
    render(<EvidenceUploadForm signedIn />);
    await user.upload(screen.getByLabelText(/Image/), imageFile(6 * 1024 * 1024));
    await user.type(screen.getByLabelText('Caption'), 'SAMPLE');
    await user.click(screen.getByRole('button', { name: 'Check evidence' }));

    expect(screen.getByRole('alert').textContent).toBe('The image must be 5 MB or smaller.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a non-image type', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<EvidenceUploadForm signedIn />);
    await user.upload(screen.getByLabelText(/Image/), imageFile(10, 'application/pdf', 'evidence.pdf'));
    await user.type(screen.getByLabelText('Caption'), 'SAMPLE');
    await user.click(screen.getByRole('button', { name: 'Check evidence' }));

    expect(screen.getByRole('alert').textContent).toBe('Only JPEG, PNG or WebP images are allowed.');
  });

  it('requires a caption', async () => {
    const user = userEvent.setup();
    render(<EvidenceUploadForm signedIn />);
    await user.upload(screen.getByLabelText(/Image/), imageFile(10));
    await user.click(screen.getByRole('button', { name: 'Check evidence' }));

    expect(screen.getByRole('alert').textContent).toBe('Add a short caption.');
  });

  it('accepts a valid image and caption without sending anything yet', async () => {
    const user = userEvent.setup();
    render(<EvidenceUploadForm signedIn />);
    await user.upload(screen.getByLabelText(/Image/), imageFile(1024));
    await user.type(screen.getByLabelText('Caption'), 'SAMPLE scoreboard');
    await user.click(screen.getByRole('button', { name: 'Check evidence' }));

    expect(screen.getByRole('status').textContent).toContain('Ready to upload evidence.png');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});