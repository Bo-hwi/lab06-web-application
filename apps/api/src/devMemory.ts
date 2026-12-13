/**
 * Local demo only: starts an in-memory MongoDB, points MONGODB_URI at it, then boots the normal server.
 * Data is lost when the process stops. Production uses src/index.ts with a real MONGODB_URI.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env['MONGODB_URI'] = mongo.getUri();
console.log('In-memory MongoDB started (data is not persisted)');

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

await import('./index.js');
