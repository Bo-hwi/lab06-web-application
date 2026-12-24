export interface ConsentRequest {
  toolName: string;
  reason: string;
}

/** Connects a running agent tool (outside React) to the consent dialog. At most one request is open. */
export function createConsentBroker() {
  let pending: { request: ConsentRequest; resolve: (approved: boolean) => void } | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  function settle(approved: boolean) {
    if (!pending) return;
    const { resolve } = pending;
    pending = null;
    emit();
    resolve(approved);
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): ConsentRequest | null => pending?.request ?? null,
    /** True only after a click on Approve. Deny, Escape, a newer request or an aborted call give false. */
    request(request: ConsentRequest, signal?: AbortSignal): Promise<boolean> {
      if (signal?.aborted) return Promise.resolve(false);
      settle(false);
      return new Promise((resolve) => {
        const entry = { request, resolve };
        pending = entry;
        signal?.addEventListener(
          'abort',
          () => {
            if (pending === entry) settle(false);
          },
          { once: true },
        );
        emit();
      });
    },
    approve: () => settle(true),
    deny: () => settle(false),
  };
}

export type ConsentBroker = ReturnType<typeof createConsentBroker>;
