import { useId, useRef, useState } from 'react';
import type { Dispatch, FormEvent } from 'react';
import { ApiError } from '../api/http';
import { requestUploadSignature } from '../api/media';
import { createPost } from '../api/posts';
import type { AuthClient } from '../lib/authClient';
import { uploadToCloudinary } from '../lib/cloudinaryUpload';
import { EVIDENCE_MIME_TYPES, validateEvidenceFile } from '../lib/uploadRules';
import type { FeedAction } from '../state/feedReducer';

export interface EvidenceUploadFormProps {
  authClient: AuthClient;
  signedIn: boolean;
  dispatch: Dispatch<FeedAction>;
}

type Phase = 'idle' | 'signing' | 'uploading' | 'saving';

function describeError(err: unknown): string {
  if (err instanceof ApiError && err.status === 401) return 'Your session has expired. Sign in again to post.';
  return err instanceof Error ? err.message : 'Upload failed.';
}

/**
 * Sprint 2: sign -> direct upload to Cloudinary with progress -> save the CDN URL.
 * Size and type are checked here before any request; the API checks them again.
 */
export function EvidenceUploadForm({ authClient, signedIn, dispatch }: EvidenceUploadFormProps) {
  const headingId = useId();
  const fileId = useId();
  const captionId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  const busy = phase !== 'idle';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('');
    setError(null);

    if (!file) return setError('Choose an image first.');
    const fileError = validateEvidenceFile(file);
    if (fileError) return setError(fileError);
    const trimmed = caption.trim();
    if (!trimmed) return setError('Add a short caption.');

    const token = await authClient.getIdToken();
    if (!token) return setError('Sign in to post evidence.');

    try {
      setPhase('signing');
      setProgress(0);
      const signature = await requestUploadSignature({ mimeType: file.type, size: file.size }, token);

      setPhase('uploading');
      const mediaUrl = await uploadToCloudinary(file, signature, setProgress);

      setPhase('saving');
      const post = await createPost({ caption: trimmed, mediaUrl }, token);

      // Same action as a realtime event: if Pusher also delivers this post, the reducer dedupes by _id.
      dispatch({ type: 'POST_RECEIVED', post });
      formRef.current?.reset();
      setFile(null);
      setCaption('');
      setStatus('Evidence posted.');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setPhase('idle');
    }
  }

  const liveText =
    phase === 'signing'
      ? 'Requesting upload permission...'
      : phase === 'uploading'
        ? `Uploading image: ${progress}%`
        : phase === 'saving'
          ? 'Saving post...'
          : status;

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
          {busy ? 'Posting...' : 'Post evidence'}
        </button>

        {phase === 'uploading' && <progress max={100} value={progress} aria-label="Upload progress" />}
        <p role="status" aria-live="polite">
          {liveText}
        </p>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
