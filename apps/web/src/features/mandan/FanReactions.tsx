import { useCallback, useId, useState } from 'react';
import { fetchReactions, sendReaction } from '../../api/client';
import { useAuthClient } from '../../state/session';
import { REACTIONS } from '../../types/tally';
import type { Reaction } from '../../types/tally';
import { useTallies } from '../tally/useTallies';

const LABELS: Record<Reaction, string> = { proud: '👏 Proud', gutted: '💔 Gutted', angry: '😡 Angry', hopeful: '🤞 Hopeful' };

export interface FanReactionsProps {
  matchId: string;
  opponent: string;
}

/** Live reaction counts for one matchday. Each signed-in fan counts once per reaction. */
export function FanReactions({ matchId, opponent }: FanReactionsProps) {
  const headingId = useId();
  const authClient = useAuthClient();
  const load = useCallback((signal: AbortSignal) => fetchReactions(matchId, signal), [matchId]);
  const { status, counts, apply } = useTallies(load);
  const [notice, setNotice] = useState('');

  async function react(kind: Reaction) {
    try {
      const token = await authClient.getIdToken();
      if (!token) {
        setNotice('Sign in on the evidence feed to react.');
        return;
      }
      const vote = await sendReaction(matchId, kind, token);
      apply(vote);
      setNotice(vote.counted ? `Counted: ${kind}.` : `You already reacted: ${kind}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send the reaction.');
    }
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>Matchday reactions: vs {opponent}</h2>
      <div role="group" aria-labelledby={headingId} className="reactions">
        {REACTIONS.map((kind) => (
          <button key={kind} type="button" onClick={() => void react(kind)}>
            {LABELS[kind]} ({counts[`reaction:${matchId}:${kind}`] ?? (status === 'loading' ? '…' : '–')})
          </button>
        ))}
      </div>
      <p role="status">{notice || (status === 'error' ? 'Live reactions are unavailable.' : '')}</p>
    </section>
  );
}
