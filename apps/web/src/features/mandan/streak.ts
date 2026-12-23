import type { Match, MatchResult } from './schema';

export function resultOf(match: Match): MatchResult {
  if (match.goalsFor > match.goalsAgainst) return 'win';
  if (match.goalsFor < match.goalsAgainst) return 'loss';
  return 'draw';
}

/** Played matches only, oldest first. Input order is never trusted; ties on time fall back to id for a stable order. */
export function playedInOrder(matches: readonly Match[]): Match[] {
  return matches
    .filter((match) => match.status === 'played')
    .toSorted((a, b) => Date.parse(a.playedAt) - Date.parse(b.playedAt) || a.id.localeCompare(b.id));
}

/** Consecutive losses ending with the most recent played match. A draw or a win ends the streak; postponed matches are ignored. */
export function currentLosingStreak(matches: readonly Match[]): number {
  let streak = 0;
  for (const match of playedInOrder(matches).toReversed()) {
    if (resultOf(match) !== 'loss') break;
    streak += 1;
  }
  return streak;
}

/** Longest run of consecutive losses anywhere in the season. */
export function longestLosingStreak(matches: readonly Match[]): number {
  let longest = 0;
  let run = 0;
  for (const match of playedInOrder(matches)) {
    run = resultOf(match) === 'loss' ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}
