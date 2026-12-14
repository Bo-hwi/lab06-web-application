export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

export const EVIDENCE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type EvidenceMimeType = (typeof EVIDENCE_MIME_TYPES)[number];

export function isEvidenceMimeType(value: string): value is EvidenceMimeType {
  return (EVIDENCE_MIME_TYPES as readonly string[]).includes(value);
}

/** Client-side gate, checked before any network request. The server must enforce the same rules again. */
export function validateEvidenceFile(file: File): string | null {
  if (!isEvidenceMimeType(file.type)) return 'Only JPEG, PNG or WebP images are allowed.';
  if (file.size === 0) return 'The selected file is empty.';
  if (file.size > MAX_EVIDENCE_BYTES) return 'The image must be 5 MB or smaller.';
  return null;
}