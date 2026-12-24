import { useCallback, useEffect, useRef } from 'react';
import type { Dispatch } from 'react';
import type { AuthClient } from '../lib/authClient';
import { isNetworkFailure } from '../lib/networkError';
import type { QueuedSubmission, SubmissionStore } from '../lib/offlineQueue';
import { sendSubmission } from '../lib/sendSubmission';
import type { FeedAction } from '../state/feedReducer';

export interface SubmissionQueue {
  retry: (clientRequestId: string) => Promise<void>;
  discard: (clientRequestId: string) => Promise<void>;
}

function toFile(item: QueuedSubmission): File {
  return new File([item.bytes], 'evidence', { type: item.mimeType });
}

function previewOf(file: File): string | null {
  try {
    return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
  } catch {
    return null;
  }
}

/**
 * Restores unsent submissions from the store after a reload, sends the offline ones when the browser fires `online`,
 * and gives failed cards a Retry and a Discard action.
 */
export function useSubmissionQueue(
  store: SubmissionStore | null,
  authClient: AuthClient,
  dispatch: Dispatch<FeedAction>,
  signedInUid: string | null = null,
): SubmissionQueue {
  const previews = useRef(new Map<string, string>());
  const inFlight = useRef(new Set<string>());

  const forgetPreview = useCallback((clientRequestId: string) => {
    const url = previews.current.get(clientRequestId);
    if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    previews.current.delete(clientRequestId);
  }, []);

  const send = useCallback(
    async (item: QueuedSubmission) => {
      if (!store || inFlight.current.has(item.clientRequestId)) return;
      const token = await authClient.getIdToken();
      if (!token) return; // Signed out: keep it queued until the user signs in again.

      inFlight.current.add(item.clientRequestId);
      dispatch({ type: 'OPTIMISTIC_RETRYING', clientRequestId: item.clientRequestId });
      try {
        const post = await sendSubmission(
          { clientRequestId: item.clientRequestId, caption: item.caption, file: toFile(item) },
          token,
        );
        await store.remove(item.clientRequestId);
        dispatch({ type: 'OPTIMISTIC_CONFIRMED', clientRequestId: item.clientRequestId, post });
        forgetPreview(item.clientRequestId);
      } catch (err) {
        if (isNetworkFailure(err)) {
          await store.put({ ...item, reason: 'offline' });
          dispatch({ type: 'OPTIMISTIC_QUEUED', clientRequestId: item.clientRequestId });
        } else {
          const error = err instanceof Error ? err.message : 'Upload failed.';
          await store.put({ ...item, reason: 'failed', error });
          dispatch({ type: 'OPTIMISTIC_FAILED', clientRequestId: item.clientRequestId, error });
        }
      } finally {
        inFlight.current.delete(item.clientRequestId);
      }
    },
    [authClient, dispatch, forgetPreview, store],
  );

  const flushOffline = useCallback(async () => {
    if (!store) return;
    for (const item of await store.list()) {
      if (item.reason === 'offline') await send(item);
    }
  }, [send, store]);

  // Restore cards once per store, then try to send whatever was waiting.
  useEffect(() => {
    if (!store) return;
    let cancelled = false;
    void store.list().then(async (items) => {
      if (cancelled) return;
      for (const item of items) {
        const previewUrl = previewOf(toFile(item));
        if (previewUrl) previews.current.set(item.clientRequestId, previewUrl);
        dispatch({
          type: 'OPTIMISTIC_ADDED',
          pending: {
            clientRequestId: item.clientRequestId,
            username: item.username,
            caption: item.caption,
            previewUrl,
            status: item.reason === 'failed' ? 'failed' : 'queued',
            ...(item.reason === 'failed' ? { error: item.error ?? 'Upload failed.' } : {}),
          },
        });
      }
      if (navigator.onLine) await flushOffline();
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch, flushOffline, store]);

  // A post queued while signed out (or before auth was restored) goes out once a user is signed in.
  useEffect(() => {
    if (signedInUid && navigator.onLine) void flushOffline();
  }, [flushOffline, signedInUid]);

  useEffect(() => {
    const onOnline = () => void flushOffline();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOffline]);

  const retry = useCallback(
    async (clientRequestId: string) => {
      if (!store) return;
      const item = (await store.list()).find((entry) => entry.clientRequestId === clientRequestId);
      if (item) await send(item);
    },
    [send, store],
  );

  const discard = useCallback(
    async (clientRequestId: string) => {
      await store?.remove(clientRequestId);
      dispatch({ type: 'OPTIMISTIC_DISCARDED', clientRequestId });
      forgetPreview(clientRequestId);
    },
    [dispatch, forgetPreview, store],
  );

  return { retry, discard };
}
