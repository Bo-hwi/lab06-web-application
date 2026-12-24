/**
 * Local demo only: starts an in-memory MongoDB (a replica set, which change streams need), points MONGODB_URI at it, then boots the normal server.
 * Data is lost when the process stops. Production uses src/index.ts with a real MONGODB_URI.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env['MONGODB_URI'] = mongo.getUri();
console.log('In-memory MongoDB started (data is not persisted)');

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

await import('./index.js');
