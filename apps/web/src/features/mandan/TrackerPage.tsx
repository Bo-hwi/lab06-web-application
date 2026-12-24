import { useId } from 'react';
import { DevErrorButton } from '../../components/DevErrorButton';
import { StoriesStrip } from '../../components/StoriesStrip';
import { FanReactions } from './FanReactions';
import { TRACKED_TEAM, currentTable, fanStories, matches, previousTable } from './fixtures';
import { positionDelta, rankTable, secondFromBottom } from './standings';
import { currentLosingStreak, longestLosingStreak, playedInOrder, resultOf } from './streak';

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function describeDelta(delta: number | null): string {
  if (delta === null) return 'New';
  if (delta > 0) return `Up ${delta}`;
  if (delta < 0) return `Down ${-delta}`;
  return 'No change';
}

export function TrackerPage() {
  const streakId = useId();
  const resultsId = useId();
  const tableId = useId();

  const streak = currentLosingStreak(matches);
  const longest = longestLosingStreak(matches);
  const ranked = rankTable(currentTable);
  const danger = secondFromBottom(currentTable);
  const recent = playedInOrder(matches).toReversed().slice(0, 5);
  const latest = recent[0];
  const postponed = matches.filter((match) => match.status === 'postponed');

  return (
    <main className="app-main tracker">
      <h1>{TRACKED_TEAM} crisis tracker</h1>
      <p className="sample-note">
        <strong>Fictional sample fixtures.</strong> {TRACKED_TEAM} and every opponent on this page are invented for the lab.
      </p>

      <section aria-labelledby={streakId} className="tracker__streak">
        <h2 id={streakId}>Current losing streak</h2>
        <p aria-live="polite">
          <span className="tracker__streak-number">{streak}</span> consecutive {streak === 1 ? 'loss' : 'losses'}
        </p>
        <p>Longest losing streak this season: {longest}</p>
        {postponed.length > 0 && <p>Postponed matches are not counted ({postponed.length} this season).</p>}
      </section>

      <section aria-labelledby={resultsId}>
        <h2 id={resultsId}>Latest results</h2>
        <ol className="tracker__results">
          {recent.map((match) => {
            const result = resultOf(match);
            return (
              <li key={match.id} className={`tracker__result tracker__result--${result}`}>
                <time dateTime={match.playedAt}>{dateFormatter.format(new Date(match.playedAt))}</time>
                <span>vs {match.opponent}</span>
                <span>
                  {match.goalsFor}–{match.goalsAgainst}
                </span>
                <strong>{result === 'win' ? 'Win' : result === 'draw' ? 'Draw' : 'Loss'}</strong>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby={tableId}>
        <h2 id={tableId}>League table</h2>
        <div className="tracker__table-wrap">
          <table className="tracker__table">
            <caption>Standings after the latest matchday (fictional league)</caption>
            <thead>
              <tr>
                <th scope="col">Pos</th>
                <th scope="col">Team</th>
                <th scope="col">P</th>
                <th scope="col">W</th>
                <th scope="col">D</th>
                <th scope="col">L</th>
                <th scope="col">GD</th>
                <th scope="col">Pts</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((row) => {
                const isDanger = danger?.team === row.team;
                const isTracked = row.team === TRACKED_TEAM;
                const className = [isDanger ? 'is-danger' : '', isTracked ? 'is-tracked' : ''].filter(Boolean).join(' ');
                return (
                  <tr key={row.team} className={className || undefined}>
                    <td>{row.position}</td>
                    <th scope="row">
                      {row.team}
                      {isDanger && <span className="tracker__badge"> (2nd from bottom)</span>}
                    </th>
                    <td>{row.played}</td>
                    <td>{row.won}</td>
                    <td>{row.drawn}</td>
                    <td>{row.lost}</td>
                    <td>{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                    <td>{row.points}</td>
                    <td>{describeDelta(positionDelta(previousTable, currentTable, row.team))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {latest && <FanReactions matchId={latest.id} opponent={latest.opponent} />}

      <StoriesStrip title="Fan reactions" stories={fanStories} />

      {import.meta.env.DEV && <DevErrorButton />}
    </main>
  );
}
