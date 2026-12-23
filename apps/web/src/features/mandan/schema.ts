import { z } from 'zod';

export const MatchSchema = z.object({
  id: z.string().min(1),
  playedAt: z.iso.datetime(),
  opponent: z.string().min(1),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  status: z.enum(['played', 'postponed']),
});

export const TableRowSchema = z.object({
  team: z.string().min(1),
  played: z.number().int().min(0),
  won: z.number().int().min(0),
  drawn: z.number().int().min(0),
  lost: z.number().int().min(0),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  points: z.number().int(),
});

export type Match = z.infer<typeof MatchSchema>;
export type TableRow = z.infer<typeof TableRowSchema>;
export type MatchResult = 'win' | 'draw' | 'loss';
