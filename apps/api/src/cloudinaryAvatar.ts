import { v2 as cloudinary } from 'cloudinary';
import type { CloudinaryConfig } from './routes/media.js';
import type { UploadAvatar } from './routes/avatar.js';

/** Real avatar store: streams the in-memory buffer to Cloudinary, one image per user. */
export function createCloudinaryAvatarUploader(config: CloudinaryConfig): UploadAvatar {
  cloudinary.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  });

  return (uid, image) =>
    new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'avatars', public_id: uid, overwrite: true, resource_type: 'image' },
        (error, result) => {
          if (error || !result) {
            reject(new Error(error?.message ?? 'Avatar upload failed'));
            return;
          }
          resolve(result.secure_url);
        },
      );
      stream.end(image);
    });
}
