import { Router } from 'express';
import type { RequestHandler } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { IMAGE_FORMATS, IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../media/imageTypes.js';

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** Slide 25 used `z.number().max(5MB)`, which also accepts 0, negatives and fractions. */
export const SignRequestSchema = z.object({
  mimeType: z.enum(IMAGE_MIME_TYPES),
  size: z.number().int().positive().max(MAX_IMAGE_BYTES),
});

export function evidenceFolder(uid: string): string {
  return `evidence-feed/${uid}`;
}

export function createMediaRouter(requireAuth: RequestHandler, config: CloudinaryConfig): Router {
  const router = Router();

  router.post('/sign', requireAuth, (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    // parse() throws ZodError, which errorHandler turns into 400.
    const { mimeType } = SignRequestSchema.parse(req.body);

    // Every signed parameter must reach Cloudinary unchanged or the upload is rejected.
    // Cloudinary accepts a signature for about one hour after `timestamp`; there is no per-request TTL.
    const paramsToSign = {
      timestamp: Math.round(Date.now() / 1000),
      folder: evidenceFolder(user.uid),
      allowed_formats: IMAGE_FORMATS[mimeType],
    };
    const signature = cloudinary.utils.api_sign_request(paramsToSign, config.apiSecret);

    res.json({
      cloudName: config.cloudName,
      apiKey: config.apiKey,
      timestamp: paramsToSign.timestamp,
      folder: paramsToSign.folder,
      allowedFormats: paramsToSign.allowed_formats,
      signature,
    });
  });

  return router;
}
