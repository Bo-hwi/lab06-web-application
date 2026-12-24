/** Raised when a request never reached the server (offline, DNS, dropped connection). */
export class NetworkError extends Error {
  constructor(message = 'Network unavailable') {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * True when a failure means "try again later" rather than "the server said no".
 * fetch() rejects with a TypeError when the request cannot be sent; our XHR upload rejects with NetworkError.
 * An HTTP error (401, 400, 500) is not a network failure: retrying it unchanged would fail the same way.
 */
export function isNetworkFailure(err: unknown, online: boolean = navigator.onLine): boolean {
  if (!online) return true;
  return err instanceof NetworkError || err instanceof TypeError;
}
