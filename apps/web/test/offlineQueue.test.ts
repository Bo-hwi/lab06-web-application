import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStore, createMemoryStore } from '../src/lib/offlineQueue';
import type { QueuedSubmission, SubmissionStore } from '../src/lib/offlineQueue';

function submission(id: string, queuedAt: number, reason: QueuedSubmission['reason'] = 'offline'): QueuedSubmission {
  return {
    clientRequestId: id,
    uid: 'uid-alice',
    caption: `SAMPLE ${id}`,
    username: 'Alice',
    mimeType: 'image/png',
    bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer,
    queuedAt,
    reason,
  };
}

const stores: Array<[string, () => SubmissionStore]> = [
  ['IndexedDB', () => createIndexedDbStore(new IDBFactory())],
  ['memory', () => createMemoryStore()],
];

describe.each(stores)('%s submission store', (_name, makeStore) => {
  it('lists submissions oldest first and keeps the image bytes', async () => {
    const store = makeStore();
    await store.put(submission('b', 2));
    await store.put(submission('a', 1));

    const items = await store.list();
    expect(items.map((item) => item.clientRequestId)).toEqual(['a', 'b']);
    expect([...new Uint8Array(items[0]!.bytes)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('overwrites by clientRequestId and removes', async () => {
    const store = makeStore();
    await store.put(submission('a', 1));
    await store.put({ ...submission('a', 1, 'failed'), error: 'Invalid signature' });
    expect(await store.list()).toEqual([expect.objectContaining({ reason: 'failed', error: 'Invalid signature' })]);

    await store.remove('a');
    expect(await store.list()).toEqual([]);
  });
});

describe('IndexedDB persistence', () => {
  it('a second store on the same database sees what the first one saved (survives a reload)', async () => {
    const factory = new IDBFactory();
    await createIndexedDbStore(factory).put(submission('kept', 1));

    const afterReload = await createIndexedDbStore(factory).list();
    expect(afterReload.map((item) => item.clientRequestId)).toEqual(['kept']);
  });
});
