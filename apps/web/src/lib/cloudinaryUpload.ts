import { z } from 'zod';
import type { UploadSignature } from '../api/media';
import { buildFormData } from './formData';

const CloudinaryUploadResponseSchema = z.object({ secure_url: z.url() });

/**
 * Step 2 of the upload flow: the browser sends the file straight to Cloudinary; the API never sees the bytes.
 * XMLHttpRequest is used because fetch() exposes no upload-progress events.
 * The body is a native FormData, so the browser writes the multipart boundary itself.
 */
export function uploadToCloudinary(
  file: File,
  signature: UploadSignature,
  onProgress: (percent: number) => void,
): Promise<string> {
  const form = buildFormData({
    file,
    api_key: signature.apiKey,
    timestamp: String(signature.timestamp),
    folder: signature.folder,
    allowed_formats: signature.allowedFormats,
    signature: signature.signature,
  });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/image/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading the image'));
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
