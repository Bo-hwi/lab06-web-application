import { StorySchema } from '../types/post';
import type { Story } from '../types/post';

/**
 * Case timeline. Real items are sourced and dated, each with its source link.
 * Items marked `sample: true` are placeholder community content, not real reports.
 */
const rawStories: unknown[] = [
  {
    id: 'ban-announced',
    label: 'Bans announced',
    date: '2026-09-23',
    summary:
      'KRAFTON announced permanent account bans and exclusion from its official esports events for Himass and TanVuu after PUBG Asia Stars 2026, and said appeals follow established procedures.',
    sourceUrl: 'https://www.invenglobal.com/articles/26456',
    sample: false,
  },
  {
    id: 'teams-respond',
    label: 'Teams respond',
    date: '2026-09-23',
    summary:
      "GAM x TE called the penalty excessive and asked for a proportionality review; Anyone's Legend said it is reviewing the decision and will support an appeal through official procedures.",
    sourceUrl: 'https://www.invenglobal.com/articles/26457',
    sample: false,
  },
  {
    id: 'sample-community-thread',
    label: 'Community thread',
    date: '2026-12-01',
    summary: 'SAMPLE: placeholder story used to demo the strip. Not a real report.',
    sample: true,
  },
];

export const stories: Story[] = rawStories.map((story) => StorySchema.parse(story));