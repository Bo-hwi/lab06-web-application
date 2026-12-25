/**
 * Evidence submissions that could not be sent yet, kept in IndexedDB so they survive a reload.
 * The image is stored as bytes (ArrayBuffer), not as a Blob: every browser can structured-clone an ArrayBuffer.
 */
export interface QueuedSubmission {
  clientRequestId: string;
  /** The author. The device may be shared, so a submission is only ever sent with this user's token. */
  uid: string;
  caption: string;
  username: string;
  mimeType: string;
  bytes: ArrayBuffer;
  queuedAt: number;
  /** offline: sent automatically when the browser is back online. failed: the server refused it; the user decides. */
  reason: 'offline' | 'failed';
  error?: string;
}

export interface SubmissionStore {
  put(submission: QueuedSubmission): Promise<void>;
  remove(clientRequestId: string): Promise<void>;
  list(): Promise<QueuedSubmission[]>;
}

const DB_NAME = 'evidence-feed';
const DB_VERSION = 1;
const STORE = 'submissions';

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function openDb(factory: IDBFactory): Promise<IDBDatabase> {
  const request = factory.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'clientRequestId' });
  };
  return promisify(request);
}

export function createIndexedDbStore(factory: IDBFactory = indexedDB): SubmissionStore {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => (dbPromise ??= openDb(factory));

  async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const tx = (await db()).transaction(STORE, mode);
    return promisify(action(tx.objectStore(STORE)));
  }

  return {
    async put(submission) {
      await run('readwrite', (store) => store.put(submission));
    },
    async remove(clientRequestId) {
      await run('readwrite', (store) => store.delete(clientRequestId));
    },
    async list() {
      const all = await run<QueuedSubmission[]>('readonly', (store) => store.getAll() as IDBRequest<QueuedSubmission[]>);
      return all.sort((a, b) => a.queuedAt - b.queuedAt);
    },
  };
}

/** For tests and for browsers without IndexedDB (e.g. some private modes): the queue lives until the tab closes. */
export function createMemoryStore(): SubmissionStore {
  const items = new Map<string, QueuedSubmission>();
  return {
    async put(submission) {
      items.set(submission.clientRequestId, submission);
    },
    async remove(clientRequestId) {
      items.delete(clientRequestId);
    },
    async list() {
      return [...items.values()].sort((a, b) => a.queuedAt - b.queuedAt);
    },
  };
}

export function createBrowserStore(): SubmissionStore {
  return typeof indexedDB === 'undefined' ? createMemoryStore() : createIndexedDbStore(indexedDB);
}
