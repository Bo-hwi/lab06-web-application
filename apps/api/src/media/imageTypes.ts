export const IMAGE_FORMATS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type ImageMimeType = keyof typeof IMAGE_FORMATS;

export const IMAGE_MIME_TYPES = Object.keys(IMAGE_FORMATS) as [ImageMimeType, ...ImageMimeType[]];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function isImageMimeType(value: string): value is ImageMimeType {
  return Object.hasOwn(IMAGE_FORMATS, value);
}

function startsWith(buffer: Buffer, bytes: readonly number[], offset = 0): boolean {
  return bytes.every((byte, i) => buffer[offset + i] === byte);
}

/**
 * Detects the real image type from the first bytes (magic bytes).
 * The client-supplied MIME type and file extension are never trusted on their own.
 */
export function detectImageType(buffer: Buffer): ImageMimeType | null {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  // WebP: "RIFF" <4-byte size> "WEBP"
  if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  return null;
}
