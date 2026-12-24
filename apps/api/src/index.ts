import mongoose from 'mongoose';
import { createApp } from './app.js';
import { createCloudinaryAvatarUploader } from './cloudinaryAvatar.js';
import { createFirebaseVerifier } from './firebase.js';
import { createPostgresClient } from './rbac/postgres.js';
import { createRbacService } from './rbac/rbacService.js';
import { createPusherPublishers } from './realtime.js';
import { watchTallies } from './tallyStream.js';
import type { CloudinaryConfig } from './routes/media.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const port = Number(process.env['PORT'] ?? 3000);
const allowedOrigins = (process.env['CLIENT_ORIGIN'] ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const mongoUri = requireEnv('MONGODB_URI');
const verifyIdToken = createFirebaseVerifier(requireEnv('FIREBASE_SERVICE_ACCOUNT_BASE64'));
const cloudinaryConfig: CloudinaryConfig = {
  cloudName: requireEnv('CLOUDINARY_CLOUD_NAME'),
  apiKey: requireEnv('CLOUDINARY_API_KEY'),
  apiSecret: requireEnv('CLOUDINARY_API_SECRET'),
};

const pusherAppId = process.env['PUSHER_APP_ID'];
const pusherKey = process.env['PUSHER_KEY'];
const pusherSecret = process.env['PUSHER_SECRET'];
const pusherCluster = process.env['PUSHER_CLUSTER'];
const publishers =
  pusherAppId && pusherKey && pusherSecret && pusherCluster
    ? createPusherPublishers({ appId: pusherAppId, key: pusherKey, secret: pusherSecret, cluster: pusherCluster })
    : null;
if (!publishers) console.warn('PUSHER_* not set: realtime broadcasts are disabled');

const databaseUrl = process.env['DATABASE_URL'];
const rbac = databaseUrl ? createRbacService(createPostgresClient(databaseUrl)) : undefined;
if (!rbac) console.warn('DATABASE_URL not set: the admin role and audit routes are disabled');

await mongoose.connect(mongoUri);
console.log('MongoDB connected');
if (publishers) watchTallies(publishers.publishTally);

createApp({
  verifyIdToken,
  cloudinary: cloudinaryConfig,
  uploadAvatar: createCloudinaryAvatarUploader(cloudinaryConfig),
  ...(publishers ? { publishPost: publishers.publishPost } : {}),
  allowedOrigins,
  ...(rbac ? { rbac } : {}),
}).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
