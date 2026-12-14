import { z } from 'zod';
import { apiBaseUrl } from '../lib/env';
import { readError } from './http';

export const UploadSignatureSchema = z.object({
  cloudName: z.string().min(1),
  apiKey: z.string().min(1),
  timestamp: z.number().int(),
  folder: z.string().min(1),
  allowedFormats: z.string().min(1),
  signature: z.string().min(1),
});

export type UploadSignature = z.infer<typeof UploadSignatureSchema>;

/** Step 1 of the upload flow: the API checks the token and the file metadata, then signs. */
export async function requestUploadSignature(
  meta: { mimeType: string; size: number },
  idToken: string,
): Promise<UploadSignature> {
  const response = await fetch(`${apiBaseUrl}/api/v2/media/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(meta),
  });
  if (!response.ok) throw await readError(response);
  return UploadSignatureSchema.parse(await response.json());
}
