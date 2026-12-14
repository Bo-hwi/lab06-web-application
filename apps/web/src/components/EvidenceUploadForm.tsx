import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { buildFormData } from '../lib/formData';
import { EVIDENCE_MIME_TYPES, validateEvidenceFile } from '../lib/uploadRules';

export interface EvidenceUploadFormProps {
  signedIn: boolean;
}

/**
 * Sprint 1 shell: collects and validates the file and caption, then builds a native FormData.
 * It sends nothing yet; the signed direct upload is Sprint 2.
 */
export function EvidenceUploadForm({ signedIn }: EvidenceUploadFormProps) {
  const headingId = useId();
  const fileId = useId();
  const captionId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('');
    setError(null);

    if (!file) return setError('Choose an image first.');
    const fileError = validateEvidenceFile(file);
    if (fileError) return setError(fileError);
    const trimmed = caption.trim();
    if (!trimmed) return setError('Add a short caption.');

    const formData = buildFormData({ file, caption: trimmed });
    setStatus(`Ready to upload ${file.name} (${formData.has('file') ? 'file attached' : 'no file'}). Upload arrives in Sprint 2.`);
  }

  return (
    <section className="upload" aria-labelledby={headingId}>
      <h2 id={headingId}>Submit evidence</h2>
      {!signedIn && <p>Sign in to submit evidence.</p>}
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={fileId}>Image (JPEG, PNG or WebP, up to 5 MB)</label>
        <input
          id={fileId}
          name="file"
          type="file"
          accept={EVIDENCE_MIME_TYPES.join(',')}
          disabled={!signedIn}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />

        <label htmlFor={captionId}>Caption</label>
        <textarea
          id={captionId}
          name="caption"
          maxLength={500}
          rows={3}
          disabled={!signedIn}
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
        />

        <button type="submit" disabled={!signedIn}>
          Check evidence
        </button>
        <p role="status">{status}</p>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}