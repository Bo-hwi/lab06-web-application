import { useCallback, useEffect, useState } from 'react';
import Pusher from 'pusher-js';
import { useRealtimeConfig } from '../../state/session';
import { TallySchema } from '../../types/tally';
import type { Tally } from '../../types/tally';

export const TALLIES_CHANNEL = 'tallies';
export const TALLY_UPDATED_EVENT = 'tally-updated';

type Counts = Readonly<Record<string, number>>;

export interface TalliesState {
  status: 'loading' | 'ready' | 'error';
  counts: Counts;
  /** Merges a count from a response or an event. */
  apply: (tally: Tally) => void;
}

/** Counters only grow, so the larger number is always the newer one, in whatever order messages arrive. */
function merge(counts: Counts, tallies: readonly Tally[]): Counts {
  const next = { ...counts };
  for (const { key, count } of tallies) next[key] = Math.max(next[key] ?? 0, count);
  return next;
}

/** Loads counters once and keeps them live. `load` must be stable (module function or useCallback). */
export function useTallies(load: (signal: AbortSignal) => Promise<Tally[]>): TalliesState {
  const [status, setStatus] = useState<TalliesState['status']>('loading');
  const [counts, setCounts] = useState<Counts>({});
  const realtime = useRealtimeConfig();
  const key = realtime?.key ?? null;
  const cluster = realtime?.cluster ?? null;

  const apply = useCallback((tally: Tally) => setCounts((current) => merge(current, [tally])), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (tallies) => {
        if (controller.signal.aborted) return;
        setCounts((current) => merge(current, tallies));
        setStatus('ready');
      },
      () => {
        if (!controller.signal.aborted) setStatus('error');
      },
    );
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (!key || !cluster) return;
    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(TALLIES_CHANNEL);
    channel.bind(TALLY_UPDATED_EVENT, (payload: unknown) => {
      const parsed = TallySchema.safeParse(payload);
      if (parsed.success) apply(parsed.data);
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(TALLIES_CHANNEL);
      pusher.disconnect();
    };
  }, [apply, key, cluster]);

  return { status, counts, apply };
}
