import { useId, useRef, useState } from 'react';
import type { Dispatch, FormEvent } from 'react';
import { createPost, requestUploadSignature } from '../api/client';
import type { AuthClient } from '../lib/authClient';
import { uploadToCloudinary } from '../lib/cloudinaryUpload';
import { EVIDENCE_MIME_TYPES, validateEvidenceFile } from '../lib/uploadRules';
import type { FeedAction } from '../state/feedReducer';

export interface EvidenceUploadFormProps {
  authClient: AuthClient;
  username: string | null;
  dispatch: Dispatch<FeedAction>;
}

type Phase = 'idle' | 'signing' | 'uploading' | 'saving';

/** A local preview is a nicety: if the browser cannot create one, the upload still proceeds without it. */
function createPreviewUrl(file: File): string | null {
  try {
    return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
  } catch {
    return null;
  }
}

function revokePreviewUrl(url: string | null) {
  if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
}

export function EvidenceUploadForm({ authClient, username, dispatch }: EvidenceUploadFormProps) {
  const headingId = useId();
  const fileId = useId();
  const captionId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const busy = phase !== 'idle';
  const signedIn = username !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!file) {
      setError('Choose an image first.');
      return;
    }
    const fileError = validateEvidenceFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    const trimmedCaption = caption.trim();
    if (!trimmedCaption) {
      setError('Add a short caption.');
      return;
    }

    const token = await authClient.getIdToken();
    if (!token || !username) {
      setError('Sign in to post evidence.');
      return;
    }

    const clientRequestId = crypto.randomUUID();
    const previewUrl = createPreviewUrl(file);
    dispatch({
      type: 'OPTIMISTIC_ADDED',
      pending: { clientRequestId, username, caption: trimmedCaption, previewUrl },
    });

    try {
      setPhase('signing');
      setProgress(0);
      const signature = await requestUploadSignature({ mimeType: file.type, size: file.size }, token);

      setPhase('uploading');
      const mediaUrl = await uploadToCloudinary(file, signature, setProgress);

      setPhase('saving');
      const post = await createPost({ caption: trimmedCaption, mediaUrl, clientRequestId }, token);

      dispatch({ type: 'OPTIMISTIC_CONFIRMED', clientRequestId, post });
      formRef.current?.reset();
      setFile(null);
      setCaption('');
    } catch (err) {
      dispatch({ type: 'OPTIMISTIC_FAILED', clientRequestId });
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      revokePreviewUrl(previewUrl);
      setPhase('idle');
    }
  }

  const statusText =
    phase === 'signing'
      ? 'Requesting upload permission…'
      : phase === 'uploading'
        ? `Uploading image: ${progress}%`
        : phase === 'saving'
          ? 'Saving post…'
          : '';

  return (
    <section className="upload" aria-labelledby={headingId}>
      <h2 id={headingId}>Submit evidence</h2>
      {!signedIn && <p>Sign in to submit evidence.</p>}
      <form ref={formRef} onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label htmlFor={fileId}>Image (JPEG, PNG or WebP, up to 5 MB)</label>
        <input
          id={fileId}
          name="file"
          type="file"
          accept={EVIDENCE_MIME_TYPES.join(',')}
          disabled={!signedIn || busy}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />

        <label htmlFor={captionId}>Caption</label>
        <textarea
          id={captionId}
          name="caption"
          maxLength={500}
          rows={3}
          disabled={!signedIn || busy}
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
        />

        <button type="submit" disabled={!signedIn || busy}>
          {busy ? 'Posting…' : 'Post evidence'}
        </button>

        {phase === 'uploading' && <progress max={100} value={progress} aria-label="Upload progress" />}
        <p role="status" aria-live="polite">
          {statusText}
        </p>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
