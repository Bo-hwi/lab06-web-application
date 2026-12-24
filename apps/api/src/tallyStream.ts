import { TallyModel } from './models/Tally.js';
import type { TallyRecord } from './models/Tally.js';
import type { PublishTally } from './realtime.js';

const REOPEN_DELAY_MS = 5_000;

/**
 * Publishes every counter change that MongoDB reports, whichever API instance wrote it.
 * Needs a replica set (Atlas is one). If the stream breaks it is reopened; changes missed meanwhile are not
 * replayed, because the next one carries the full count anyway. Returns a stop function.
 */
export function watchTallies(publish: PublishTally, reopenDelayMs = REOPEN_DELAY_MS): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let close: () => Promise<void> = async () => {};

  function open() {
    const stream = TallyModel.watch<TallyRecord>([{ $match: { operationType: { $in: ['insert', 'update'] } } }], {
      fullDocument: 'updateLookup',
    });
    let failed = false;
    close = () => stream.close();

    stream.on('change', (change) => {
      if (!('fullDocument' in change) || !change.fullDocument) return;
      const { _id, count } = change.fullDocument;
      publish({ key: _id, count }).catch((err: unknown) => console.error('[api] tally publish failed', err));
    });
    stream.on('error', (err) => {
      if (stopped || failed) return;
      failed = true;
      console.error('[api] tally change stream failed, reopening', err);
      stream.close().catch(() => {});
      timer = setTimeout(open, reopenDelayMs);
    });
  }

  open();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await close();
  };
}
