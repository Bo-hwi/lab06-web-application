import { Router } from 'express';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { HttpError } from '../middleware/httpError.js';
import { detectImageType, isImageMimeType } from '../media/imageTypes.js';

export const MAX_AVATAR_BYTES = 1024 * 1024;

/** Stores the avatar bytes and returns a public URL. Injected so tests never touch Cloudinary. */
export type UploadAvatar = (uid: string, image: Buffer) => Promise<string>;

// Avatars are the only files proxied through the API (small, size-capped, kept in memory).
// fileFilter is synchronous on purpose: async filters were the root of GHSA-qvfw-j98x-7q72.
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

    // The declared MIME type is client-controlled; the bytes decide.
    const detected = detectImageType(file.buffer);
    if (detected === null || detected !== file.mimetype) {
      throw new HttpError(400, 'File content does not match an allowed image type');
    }

    const avatarUrl = await uploadAvatar(user.uid, file.buffer);
    res.json({ avatarUrl });
  });

  return router;
}