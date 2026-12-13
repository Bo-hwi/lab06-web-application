import mongoose from 'mongoose';
import { createApp } from './app.js';
import { createFirebaseVerifier } from './firebase.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const port = Number(process.env['PORT'] ?? 3000);
const mongoUri = requireEnv('MONGODB_URI');
const verifyIdToken = createFirebaseVerifier(requireEnv('FIREBASE_SERVICE_ACCOUNT_BASE64'));

await mongoose.connect(mongoUri);
console.log('MongoDB connected');

createApp({ verifyIdToken }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});