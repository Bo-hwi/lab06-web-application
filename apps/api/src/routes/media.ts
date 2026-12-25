import { Router } from 'express';
import type { RequestHandler } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { rateLimitByUser } from '../middleware/rateLimit.js';
import type { RateLimiter } from '../middleware/rateLimit.js';
import { IMAGE_FORMATS, IMAGE_MIME_TYPES } from '../media/imageTypes.js';

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export const SignRequestSchema = z.object({
  mimeType: z.enum(IMAGE_MIME_TYPES),
  size: z.number().int().positive().max(MAX_EVIDENCE_BYTES),
});

export function evidenceFolder(uid: string): string {
  return `evidence-feed/${uid}`;
}

export function createMediaRouter(requireAuth: RequestHandler, config: CloudinaryConfig, limiter: RateLimiter): Router {
  const router = Router();

  router.post('/sign', requireAuth, rateLimitByUser(limiter), (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    const { mimeType } = SignRequestSchema.parse(req.body);

    // Every signed parameter must be sent unchanged by the browser, or Cloudinary rejects the upload.
    // Cloudinary signatures expire one hour after `timestamp`; there is no separate TTL parameter.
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