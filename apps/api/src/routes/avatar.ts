import { Router } from 'express';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { HttpError } from '../middleware/httpError.js';
import { MAX_IMAGE_BYTES, detectImageType, isImageMimeType } from '../media/imageTypes.js';

/** Slide 11: `limits.fileSize` <= 5 MB. */
export const MAX_AVATAR_BYTES = MAX_IMAGE_BYTES;

/** Stores the avatar bytes and returns a public URL. Injected so tests never touch Cloudinary. */
export type UploadAvatar = (uid: string, image: Buffer) => Promise<string>;

// Avatars are the only files proxied through the API (small, size-capped, kept in memory).
// multer >= 2.3.0 (here 2.5) with a synchronous fileFilter: GHSA-qvfw-j98x-7q72 was a
// limits.fileSize bypass when fileFilter was asynchronous.
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, callback) => {
    if (isImageMimeType(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new HttpError(400, 'Unsupported file type'));
    }
  },
});

export function createAvatarRouter(requireAuth: RequestHandler, uploadAvatar: UploadAvatar): Router {
  const router = Router();

  router.post('/me/avatar', requireAuth, avatarUpload.single('avatar'), async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    const file = req.file;
    if (!file) throw new HttpError(400, 'Missing avatar file');

    // The declared MIME type and the extension are client-controlled; the bytes decide.
    const detected = detectImageType(file.buffer);
    if (detected === null || detected !== file.mimetype) {
      throw new HttpError(400, 'File content does not match an allowed image type');
    }

    const avatarUrl = await uploadAvatar(user.uid, file.buffer);
    res.json({ avatarUrl });
  });

  return router;
}
