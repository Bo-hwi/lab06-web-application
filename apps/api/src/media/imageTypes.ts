export const IMAGE_FORMATS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type ImageMimeType = keyof typeof IMAGE_FORMATS;

export const IMAGE_MIME_TYPES = Object.keys(IMAGE_FORMATS) as [ImageMimeType, ...ImageMimeType[]];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
