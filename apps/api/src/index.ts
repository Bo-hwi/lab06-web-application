import { createApp } from './app.js';
import { createCloudinaryAvatarUploader } from './cloudinaryAvatar.js';
import { connectDb } from './db.js';
import { createFirebaseVerifier } from './firebase.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const port = Number(process.env['PORT'] ?? 3000);

// Server-only secrets: never prefixed with VITE_, never sent to the browser.
const verifyIdToken = createFirebaseVerifier(requireEnv('FIREBASE_SERVICE_ACCOUNT_BASE64'));
const cloudinary = {
  cloudName: requireEnv('CLOUDINARY_CLOUD_NAME'),
  apiKey: requireEnv('CLOUDINARY_API_KEY'),
  apiSecret: requireEnv('CLOUDINARY_API_SECRET'),
};

await connectDb(requireEnv('MONGODB_URI'));
console.log('MongoDB connected');

createApp({ verifyIdToken, cloudinary, uploadAvatar: createCloudinaryAvatarUploader(cloudinary) }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
