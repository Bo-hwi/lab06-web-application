import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import type { ConsentBroker } from './consentBroker';

export function ConsentDialog({ broker }: { broker: ConsentBroker }) {
  const request = useSyncExternalStore(broker.subscribe, broker.getSnapshot);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const denyRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const reasonId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!request || !dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    // Focus the safe choice, so a stray Enter never approves.
    denyRef.current?.focus();
    return () => {
      if (typeof dialog.close === 'function') dialog.close();
    };
  }, [request]);

  if (!request) return null;
  return (
    <dialog
      ref={dialogRef}
      className="consent-dialog"
      aria-labelledby={titleId}
      aria-describedby={reasonId}
      onCancel={(event) => {
        event.preventDefault();
        broker.deny();
      }}
    >
      <h2 id={titleId}>Approve agent action?</h2>
      <p id={reasonId}>{request.reason}</p>
      <p>
        Tool: <code>{request.toolName}</code>
      </p>
      <div className="sign-in-dialog__actions">
        <button ref={denyRef} type="button" onClick={broker.deny}>
          Deny
        </button>
        <button type="button" onClick={broker.approve}>
          Approve
        </button>
      </div>
    </dialog>
  );
}
