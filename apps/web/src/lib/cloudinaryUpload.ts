import { z } from 'zod';
import type { UploadSignature } from '../api/client';
import { NetworkError } from './networkError';

const CloudinaryUploadResponseSchema = z.object({ secure_url: z.url() });

/**
 * Uploads the file straight from the browser to Cloudinary with a server-issued signature.
 * XMLHttpRequest is used because fetch() has no upload-progress events.
 * The body is a native FormData: the browser writes the multipart Content-Type and boundary itself.
 */
export function uploadToCloudinary(
  file: Blob,
  signature: UploadSignature,
  onProgress: (percent: number) => void,
): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('folder', signature.folder);
  form.append('allowed_formats', signature.allowedFormats);
  form.append('signature', signature.signature);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/image/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new NetworkError('Network error while uploading the image'));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Image upload failed with status ${xhr.status}`));
        return;
      }
      try {
        const parsed = CloudinaryUploadResponseSchema.parse(JSON.parse(xhr.responseText));
        onProgress(100);
        resolve(parsed.secure_url);
      } catch {
        reject(new Error('Unexpected response from the image service'));
      }
    };

    xhr.send(form);
  });
}
