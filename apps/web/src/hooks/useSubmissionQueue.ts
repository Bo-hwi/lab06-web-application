import { useCallback, useEffect, useRef } from 'react';
import type { Dispatch } from 'react';
import type { AuthClient } from '../lib/authClient';
import { isNetworkFailure } from '../lib/networkError';
import type { QueuedSubmission, SubmissionStore } from '../lib/offlineQueue';
import { sendSubmission } from '../lib/sendSubmission';
import type { FeedAction } from '../state/feedReducer';
import type { Post } from '../types/post';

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
  // A ref, so a user change does not recreate the callbacks and restore every card again.
  const uidRef = useRef(signedInUid);
  // Declared first: the effects below read the ref in the same commit.
  useEffect(() => {
    uidRef.current = signedInUid;
  }, [signedInUid]);

  const forgetPreview = useCallback((clientRequestId: string) => {
    const url = previews.current.get(clientRequestId);
    if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    previews.current.delete(clientRequestId);
  }, []);

  const send = useCallback(
    async (queued: QueuedSubmission) => {
      const { clientRequestId } = queued;
      if (!store || inFlight.current.has(clientRequestId) || queued.uid !== uidRef.current) return;
      // Claim before the first await: a flush on mount and a flush on sign-in run at the same time.
      inFlight.current.add(clientRequestId);
      try {
        const token = await authClient.getIdToken();
        if (!token || queued.uid !== uidRef.current) return; // Signed out or switched user: keep it for its author.

        // The caller's list may be stale: another flush may have sent this item, or the user discarded it.
        const item = (await store.list()).find((entry) => entry.clientRequestId === clientRequestId);
        if (!item) return;

        dispatch({ type: 'OPTIMISTIC_RETRYING', clientRequestId });
        let post: Post;
        try {
          post = await sendSubmission({ clientRequestId, caption: item.caption, file: toFile(item) }, token);
        } catch (err) {
          const offline = isNetworkFailure(err);
          const error = err instanceof Error ? err.message : 'Upload failed.';
          // If this write fails, the copy already in the store stays valid; the card must still leave "Posting…".
          await store
            .put(offline ? { ...item, reason: 'offline' } : { ...item, reason: 'failed', error })
            .catch(() => {});
          dispatch(
            offline
              ? { type: 'OPTIMISTIC_QUEUED', clientRequestId }
              : { type: 'OPTIMISTIC_FAILED', clientRequestId, error },
          );
          return;
        }
        // The post is saved. If this delete fails, a later resend gets the same post back (unique clientRequestId).
        await store.remove(clientRequestId).catch(() => {});
        dispatch({ type: 'OPTIMISTIC_CONFIRMED', clientRequestId, post });
        forgetPreview(clientRequestId);
      } finally {
        inFlight.current.delete(clientRequestId);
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
      const refuse = (error: string) => dispatch({ type: 'OPTIMISTIC_FAILED', clientRequestId, error });
      if (!item) return refuse('This post is not saved on this device. Submit the form again.');
      if (item.uid !== uidRef.current) return refuse(`Sign in as ${item.username} to send this post.`);
      await send(item);
    },
    [dispatch, send, store],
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
