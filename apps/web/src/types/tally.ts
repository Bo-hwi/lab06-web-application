import { z } from 'zod';

/** Mirrors the API's TallyDto. */
export const TallySchema = z.object({ key: z.string().min(1), count: z.number().int().nonnegative() });
export const TallyListSchema = z.array(TallySchema);
export const VoteSchema = TallySchema.extend({ counted: z.boolean() });

export type Tally = z.infer<typeof TallySchema>;
export type Vote = z.infer<typeof VoteSchema>;

export const PETITION_KEY = 'petition';
export const REACTIONS = ['proud', 'gutted', 'angry', 'hopeful'] as const;
export type Reaction = (typeof REACTIONS)[number];
