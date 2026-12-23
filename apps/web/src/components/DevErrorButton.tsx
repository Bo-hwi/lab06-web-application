import { useState } from 'react';

/** Development only: throws during render so the Sentry ErrorBoundary and error reporting can be demonstrated. */
export function DevErrorButton() {
  const [shouldThrow, setShouldThrow] = useState(false);
  if (shouldThrow) throw new Error('Sentry test error from the Man Dan FC tracker');
  return (
    <button type="button" className="dev-error-button" onClick={() => setShouldThrow(true)}>
      Trigger test error (dev only)
    </button>
  );
}
