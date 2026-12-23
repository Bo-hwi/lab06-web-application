import type { TableRow } from './schema';

export interface RankedRow extends TableRow {
  position: number;
  goalDifference: number;
}

/** League order: points, then goal difference, then goals scored, then team name (alphabetical) as a deterministic final tiebreak. */
export function rankTable(rows: readonly TableRow[]): RankedRow[] {
  return rows
    .map((row) => ({ ...row, goalDifference: row.goalsFor - row.goalsAgainst, position: 0 }))
    .toSorted(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.localeCompare(b.team),
    )
    .map((row, index) => ({ ...row, position: index + 1 }));
}

/** The team in the second-to-last position, or null when the league has fewer than two teams. */
export function secondFromBottom(rows: readonly TableRow[]): RankedRow | null {
  if (rows.length < 2) return null;
  const ranked = rankTable(rows);
  return ranked[ranked.length - 2] ?? null;
}

/** Positions gained since the previous table (positive = moved up), or null if the team is missing from either table. */
export function positionDelta(previous: readonly TableRow[], current: readonly TableRow[], team: string): number | null {
  const before = rankTable(previous).find((row) => row.team === team);
  const after = rankTable(current).find((row) => row.team === team);
  if (!before || !after) return null;
  return before.position - after.position;
}
