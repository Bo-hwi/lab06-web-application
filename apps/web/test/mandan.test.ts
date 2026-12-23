import { describe, expect, it } from 'vitest';
import { TRACKED_TEAM, currentTable, matches, previousTable } from '../src/features/mandan/fixtures';
import type { Match, TableRow } from '../src/features/mandan/schema';
import { positionDelta, rankTable, secondFromBottom } from '../src/features/mandan/standings';
import { currentLosingStreak, longestLosingStreak, playedInOrder, resultOf } from '../src/features/mandan/streak';

let day = 0;
function match(goalsFor: number, goalsAgainst: number, status: Match['status'] = 'played'): Match {
  day += 1;
  return {
    id: `m-${String(day).padStart(3, '0')}`,
    playedAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
    opponent: 'Opponent',
    goalsFor,
    goalsAgainst,
    status,
  };
}

const L = () => match(0, 1);
const W = () => match(2, 0);
const D = () => match(1, 1);
const P = () => match(0, 0, 'postponed');

function row(team: string, points: number, goalsFor: number, goalsAgainst: number): TableRow {
  return { team, played: 10, won: 0, drawn: 0, lost: 0, goalsFor, goalsAgainst, points };
}

describe('losing streak', () => {
  it('is 0 for no matches', () => {
    expect(currentLosingStreak([])).toBe(0);
    expect(longestLosingStreak([])).toBe(0);
  });

  it('counts consecutive losses ending with the latest match', () => {
    expect(currentLosingStreak([W(), L(), L(), L()])).toBe(3);
  });

  it('is reset by a draw', () => {
    expect(currentLosingStreak([L(), L(), D()])).toBe(0);
    expect(currentLosingStreak([L(), L(), D(), L()])).toBe(1);
  });

  it('is reset by a win', () => {
    expect(currentLosingStreak([L(), L(), W(), L(), L()])).toBe(2);
  });

  it('ignores postponed matches instead of breaking the streak', () => {
    expect(currentLosingStreak([L(), P(), L(), P()])).toBe(2);
  });

  it('sorts by playedAt, not by input order', () => {
    const ordered = [W(), L(), L()];
    const shuffled = [ordered[2]!, ordered[0]!, ordered[1]!];
    expect(currentLosingStreak(shuffled)).toBe(2);
    expect(playedInOrder(shuffled).map((m) => m.id)).toEqual(ordered.map((m) => m.id));
  });

  it('finds the longest run anywhere in the season', () => {
    expect(longestLosingStreak([L(), L(), L(), W(), L(), D()])).toBe(3);
  });

  it('classifies results', () => {
    expect([resultOf(W()), resultOf(D()), resultOf(L())]).toEqual(['win', 'draw', 'loss']);
  });
});

describe('standings', () => {
  it('orders by points, then goal difference, then goals for, then name', () => {
    const ranked = rankTable([
      row('Delta', 10, 10, 10),
      row('Alpha', 10, 12, 10),
      row('Bravo', 10, 14, 12),
      row('Charlie', 12, 1, 9),
      row('Echo', 10, 10, 10),
    ]);
    expect(ranked.map((r) => r.team)).toEqual(['Charlie', 'Bravo', 'Alpha', 'Delta', 'Echo']);
    expect(ranked.map((r) => r.position)).toEqual([1, 2, 3, 4, 5]);
  });

  it('returns null for second-from-bottom when there are fewer than two teams', () => {
    expect(secondFromBottom([])).toBeNull();
    expect(secondFromBottom([row('Solo', 3, 1, 0)])).toBeNull();
  });

  it('with exactly two teams, second-from-bottom is the leader', () => {
    expect(secondFromBottom([row('Low', 1, 0, 3), row('High', 9, 5, 0)])?.team).toBe('High');
  });

  it('reports positions gained or lost, and null for an unknown team', () => {
    const before = [row('A', 9, 5, 0), row('B', 6, 3, 1), row('C', 3, 1, 4)];
    const after = [row('A', 9, 5, 0), row('B', 6, 3, 4), row('C', 12, 7, 4)];
    expect(positionDelta(before, after, 'C')).toBe(2);
    expect(positionDelta(before, after, 'B')).toBe(-1);
    expect(positionDelta(before, after, 'Nobody')).toBeNull();
  });
});

describe('fictional sample fixtures', () => {
  it('Man Dan FC: 4-match losing streak across a postponed fixture, second from bottom, down one place', () => {
    expect(currentLosingStreak(matches)).toBe(4);
    expect(longestLosingStreak(matches)).toBe(4);
    expect(secondFromBottom(currentTable)?.team).toBe(TRACKED_TEAM);
    expect(positionDelta(previousTable, currentTable, TRACKED_TEAM)).toBe(-1);
  });

  it('the table row agrees with the match list', () => {
    const played = playedInOrder(matches);
    const results = played.map(resultOf);
    const tableRow = currentTable.find((r) => r.team === TRACKED_TEAM);
    expect(tableRow).toMatchObject({
      played: played.length,
      won: results.filter((r) => r === 'win').length,
      drawn: results.filter((r) => r === 'draw').length,
      lost: results.filter((r) => r === 'loss').length,
      goalsFor: played.reduce((sum, m) => sum + m.goalsFor, 0),
      goalsAgainst: played.reduce((sum, m) => sum + m.goalsAgainst, 0),
    });
  });

  it('previous table breaks the 5-point tie with Hilltop Borough on goals scored', () => {
    const ranked = rankTable(previousTable);
    const manDan = ranked.find((r) => r.team === TRACKED_TEAM);
    const hilltop = ranked.find((r) => r.team === 'Hilltop Borough');
    expect(manDan?.goalDifference).toBe(hilltop?.goalDifference);
    expect(manDan?.position).toBeLessThan(hilltop?.position ?? 0);
  });
});
