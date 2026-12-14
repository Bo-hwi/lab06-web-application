import { createApp } from './app.js';
import { connectDb } from './db.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const port = Number(process.env['PORT'] ?? 3000);

await connectDb(requireEnv('MONGODB_URI'));
console.log('MongoDB connected');

createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
