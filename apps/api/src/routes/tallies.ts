import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { castVote, readTallies } from '../tallies.js';

export const PETITION_KEY = 'petition';
export const REACTIONS = ['proud', 'gutted', 'angry', 'hopeful'] as const;

const MatchParams = z.object({ matchId: z.string().regex(/^md-\d{2}$/) });
const ReactionBody = z.object({ kind: z.enum(REACTIONS) });

const reactionKey = (matchId: string, kind: string) => `reaction:${matchId}:${kind}`;

/** Petition signatures and matchday reactions: public counts, one vote per signed-in user. */
export function createTalliesRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get('/petition', async (_req, res) => {
    const [tally] = await readTallies([PETITION_KEY]);
    res.json(tally);
  });

  router.post('/petition/sign', requireAuth, async (req, res) => {
    if (!req.user) throw new HttpError(401, 'Not authenticated');
    const vote = await castVote(PETITION_KEY, req.user.uid);
    res.status(vote.counted ? 201 : 200).json(vote);
  });

  router.get('/matchdays/:matchId/reactions', async (req, res) => {
    const { matchId } = MatchParams.parse(req.params);
    res.json(await readTallies(REACTIONS.map((kind) => reactionKey(matchId, kind))));
  });

  router.post('/matchdays/:matchId/reactions', requireAuth, async (req, res) => {
    if (!req.user) throw new HttpError(401, 'Not authenticated');
    const { matchId } = MatchParams.parse(req.params);
    const { kind } = ReactionBody.parse(req.body);
    const vote = await castVote(reactionKey(matchId, kind), req.user.uid);
    res.status(vote.counted ? 201 : 200).json(vote);
  });

  return router;
}
