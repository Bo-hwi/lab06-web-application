import { useId, useState } from 'react';
import { fetchPetition, signPetition } from '../../api/client';
import { useAuthClient } from '../../state/session';
import { PETITION_KEY } from '../../types/tally';
import { useTallies } from './useTallies';

export function PetitionPanel() {
  const headingId = useId();
  const authClient = useAuthClient();
  const { status, counts, apply } = useTallies(fetchPetition);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const count = counts[PETITION_KEY];

  async function handleSign() {
    if (pending) return;
    setPending(true);
    try {
      const token = await authClient.getIdToken();
      if (!token) {
        setNotice('Sign in to sign the petition.');
        return;
      }
      const vote = await signPetition(token);
      apply(vote);
      setNotice(vote.counted ? 'Thank you, your signature is counted.' : 'You have already signed.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not sign the petition.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="petition">
      <h2 id={headingId}>Petition for a transparent appeal</h2>
      <p>Class demo: signatures are stored by this app only and are not sent to KRAFTON.</p>
      <p>
        {count !== undefined ? (
          <>
            <strong className="petition__count">{count}</strong> {count === 1 ? 'signature' : 'signatures'}
          </>
        ) : status === 'error' ? (
          'The signature count is unavailable.'
        ) : (
          'Loading signatures…'
        )}
      </p>
      <button type="button" disabled={pending} onClick={() => void handleSign()}>
        {pending ? 'Signing…' : 'Sign the petition'}
      </button>
      <p role="status">{notice}</p>
    </section>
  );
}
