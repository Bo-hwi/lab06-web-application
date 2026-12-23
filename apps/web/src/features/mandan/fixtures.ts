import { z } from 'zod';
import { MatchSchema, TableRowSchema } from './schema';
import type { Match, TableRow } from './schema';
import { StorySchema } from '../../types/post';
import type { Story } from '../../types/post';

/**
 * Fictional sample fixtures. Man Dan FC and every opponent below are invented for this lab;
 * no result here describes a real club or a real match.
 */
export const TRACKED_TEAM = 'Man Dan FC';

const rawMatches: unknown[] = [
  { id: 'md-07', playedAt: '2026-11-22T12:00:00.000Z', opponent: 'Riverside Rovers', goalsFor: 0, goalsAgainst: 2, status: 'played' },
  { id: 'md-01', playedAt: '2026-10-04T12:00:00.000Z', opponent: 'Harbour Town', goalsFor: 2, goalsAgainst: 1, status: 'played' },
  { id: 'md-09', playedAt: '2026-12-06T12:00:00.000Z', opponent: 'Northgate United', goalsFor: 1, goalsAgainst: 3, status: 'played' },
  { id: 'md-03', playedAt: '2026-10-18T12:00:00.000Z', opponent: 'Eastfield Athletic', goalsFor: 0, goalsAgainst: 1, status: 'played' },
  { id: 'md-08', playedAt: '2026-11-29T12:00:00.000Z', opponent: 'Valley Wanderers', goalsFor: 0, goalsAgainst: 0, status: 'postponed' },
  { id: 'md-02', playedAt: '2026-10-11T12:00:00.000Z', opponent: 'Coastline City', goalsFor: 1, goalsAgainst: 1, status: 'played' },
  { id: 'md-05', playedAt: '2026-11-08T12:00:00.000Z', opponent: 'Hilltop Borough', goalsFor: 1, goalsAgainst: 1, status: 'played' },
  { id: 'md-10', playedAt: '2026-12-13T12:00:00.000Z', opponent: 'Old Mill Albion', goalsFor: 0, goalsAgainst: 1, status: 'played' },
  { id: 'md-04', playedAt: '2026-10-25T12:00:00.000Z', opponent: 'Westbrook', goalsFor: 1, goalsAgainst: 2, status: 'played' },
  { id: 'md-06', playedAt: '2026-11-15T12:00:00.000Z', opponent: 'Southport Lions', goalsFor: 2, goalsAgainst: 3, status: 'played' },
];

const rawPreviousTable: unknown[] = [
  { team: 'Northgate United', played: 8, won: 6, drawn: 1, lost: 1, goalsFor: 15, goalsAgainst: 6, points: 19 },
  { team: 'Old Mill Albion', played: 8, won: 5, drawn: 2, lost: 1, goalsFor: 12, goalsAgainst: 6, points: 17 },
  { team: 'Riverside Rovers', played: 8, won: 4, drawn: 2, lost: 2, goalsFor: 11, goalsAgainst: 8, points: 14 },
  { team: 'Eastfield Athletic', played: 8, won: 3, drawn: 3, lost: 2, goalsFor: 9, goalsAgainst: 8, points: 12 },
  { team: 'Coastline City', played: 8, won: 3, drawn: 1, lost: 4, goalsFor: 8, goalsAgainst: 10, points: 10 },
  { team: 'Man Dan FC', played: 8, won: 1, drawn: 2, lost: 5, goalsFor: 8, goalsAgainst: 14, points: 5 },
  { team: 'Hilltop Borough', played: 8, won: 1, drawn: 2, lost: 5, goalsFor: 6, goalsAgainst: 12, points: 5 },
  { team: 'Westbrook', played: 8, won: 0, drawn: 3, lost: 5, goalsFor: 5, goalsAgainst: 12, points: 3 },
];

const rawCurrentTable: unknown[] = [
  { team: 'Northgate United', played: 9, won: 7, drawn: 1, lost: 1, goalsFor: 18, goalsAgainst: 7, points: 22 },
  { team: 'Old Mill Albion', played: 9, won: 6, drawn: 2, lost: 1, goalsFor: 13, goalsAgainst: 6, points: 20 },
  { team: 'Riverside Rovers', played: 9, won: 4, drawn: 3, lost: 2, goalsFor: 12, goalsAgainst: 9, points: 15 },
  { team: 'Eastfield Athletic', played: 9, won: 3, drawn: 4, lost: 2, goalsFor: 10, goalsAgainst: 9, points: 13 },
  { team: 'Coastline City', played: 9, won: 3, drawn: 2, lost: 4, goalsFor: 9, goalsAgainst: 11, points: 11 },
  { team: 'Hilltop Borough', played: 9, won: 2, drawn: 2, lost: 5, goalsFor: 8, goalsAgainst: 13, points: 8 },
  { team: 'Man Dan FC', played: 9, won: 1, drawn: 2, lost: 6, goalsFor: 8, goalsAgainst: 15, points: 5 },
  { team: 'Westbrook', played: 9, won: 0, drawn: 4, lost: 5, goalsFor: 6, goalsAgainst: 13, points: 4 },
];

const rawFanStories: unknown[] = [
  { id: 'fan-1', label: 'Away end', date: '2026-12-13', summary: 'SAMPLE: "Four in a row. We still sang for ninety minutes."', sample: true },
  { id: 'fan-2', label: 'Supporters club', date: '2026-12-13', summary: 'SAMPLE: fans plan a banner for the next home match.', sample: true },
  { id: 'fan-3', label: 'Podcast', date: '2026-12-12', summary: 'SAMPLE: "Second from bottom is not relegation yet."', sample: true },
];

export const matches: Match[] = z.array(MatchSchema).parse(rawMatches);
export const previousTable: TableRow[] = z.array(TableRowSchema).parse(rawPreviousTable);
export const currentTable: TableRow[] = z.array(TableRowSchema).parse(rawCurrentTable);
export const fanStories: Story[] = z.array(StorySchema).parse(rawFanStories);
