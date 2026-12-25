import { useEffect, useId, useRef, useState } from 'react';
import type { Dispatch, FormEvent } from 'react';
import type { AuthClient } from '../lib/authClient';
import { isNetworkFailure } from '../lib/networkError';
import type { SubmissionStore } from '../lib/offlineQueue';
import { sendSubmission } from '../lib/sendSubmission';
import type { SendPhase } from '../lib/sendSubmission';
import { EVIDENCE_MIME_TYPES, validateEvidenceFile } from '../lib/uploadRules';
import type { FeedAction } from '../state/feedReducer';

export interface EvidenceUploadFormProps {
  authClient: AuthClient;
  uid: string | null;
  username: string | null;
  dispatch: Dispatch<FeedAction>;
  /** Where unsent submissions are kept. Without a store, a failed post is shown as failed but not kept. */
  store?: SubmissionStore | null;
}

type Phase = 'idle' | SendPhase;

/** A local preview is a nicety: if the browser cannot create one, the upload still proceeds without it. */
function createPreviewUrl(file: Blob): string | null {
  try {
    return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
  } catch {
    return null;
  }
}

/** File.arrayBuffer() is missing in some test DOMs; Response reads any Blob. */
function readBytes(file: Blob): Promise<ArrayBuffer> {
  return typeof file.arrayBuffer === 'function' ? file.arrayBuffer() : new Response(file).arrayBuffer();
}

export function EvidenceUploadForm({ authClient, uid, username, dispatch, store = null }: EvidenceUploadFormProps) {
  const headingId = useId();
  const fileId = useId();
  const captionId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  // State updates are asynchronous, so two fast clicks can both see phase === 'idle'. A ref is updated at once.
  const submittingRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const busy = phase !== 'idle';
  const signedIn = username !== null;

  // The queue sends the post on this event, so the offline message is no longer true.
  useEffect(() => {
    const clearNotice = () => setNotice('');
    window.addEventListener('online', clearNotice);
    return () => window.removeEventListener('online', clearNotice);
  }, []);

  function resetForm() {
    formRef.current?.reset();
    setFile(null);
    setCaption('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    setNotice('');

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

    submittingRef.current = true;
    try {
      const token = await authClient.getIdToken();
      if (!token || !uid || !username) {
        setError('Sign in to post evidence.');
        return;
      }

      const clientRequestId = crypto.randomUUID();
      const previewUrl = createPreviewUrl(file);
      dispatch({
        type: 'OPTIMISTIC_ADDED',
        pending: { clientRequestId, username, caption: trimmedCaption, previewUrl, status: 'sending' },
      });

      try {
        setProgress(0);
        const post = await sendSubmission({ clientRequestId, caption: trimmedCaption, file }, token, {
          onPhase: setPhase,
          onProgress: setProgress,
        });
        dispatch({ type: 'OPTIMISTIC_CONFIRMED', clientRequestId, post });
        // The saved post shows the Cloudinary image; a queued or failed card keeps its preview until it is resolved.
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        resetForm();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed.';
        const offline = isNetworkFailure(err);
        let stored = false;
        if (store) {
          try {
            await store.put({
              clientRequestId,
              uid,
              caption: trimmedCaption,
              username,
              mimeType: file.type,
              bytes: await readBytes(file),
              queuedAt: Date.now(),
              reason: offline ? 'offline' : 'failed',
              ...(offline ? {} : { error: message }),
            });
            stored = true;
          } catch {
            // Quota or private mode: nothing was kept, so fall through to "failed" and leave the form filled in.
          }
        }
        if (offline && stored) {
          dispatch({ type: 'OPTIMISTIC_QUEUED', clientRequestId });
          setNotice('You are offline. The post is saved on this device and will be sent when you are back online.');
          resetForm();
        } else {
          dispatch({ type: 'OPTIMISTIC_FAILED', clientRequestId, error: message });
          setError(message);
        }
      }
    } finally {
      submittingRef.current = false;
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
          : notice;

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
