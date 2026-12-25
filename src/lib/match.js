const DAY = 86400000;
export const RESPONSE_DAYS = 3;

export function toDate(ts) {
  if (!ts) return null;
  return ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
}

const time = ts => toDate(ts)?.getTime() ?? 0;

export function formatTime(date) {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

export function formatShort(ts) {
  const d = toDate(ts);
  if (!d) return '';
  const day = d.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });
  return day + ' · ' + formatTime(d);
}

export function daysLeft(requestedAt, now = new Date()) {
  if (!requestedAt) return RESPONSE_DAYS;
  return RESPONSE_DAYS - Math.floor((now - toDate(requestedAt)) / DAY);
}

export function records(results) {
  const table = {};
  for (const r of results) {
    if (!r.winnerId) continue;
    const loserId = r.winnerId === r.fromTeamId ? r.toTeamId : r.fromTeamId;
    table[r.winnerId] ??= { w: 0, l: 0 };
    table[loserId] ??= { w: 0, l: 0 };
    table[r.winnerId].w += 1;
    table[loserId].l += 1;
  }
  return table;
}

// Positions of both teams before and after a result, saved on the result itself.
export function rankPositions(teams, winnerId, loserId, ladderMoves) {
  const winner = teams.find(t => t.id === winnerId);
  const loser = teams.find(t => t.id === loserId);
  if (!winner || !loser) return null;
  const moves = ladderMoves && winner.position > loser.position;
  return {
    [winnerId]: { before: winner.position, after: moves ? loser.position : winner.position },
    [loserId]: { before: loser.position, after: moves ? loser.position + 1 : loser.position },
  };
}

export function resultNote(result) {
  const winner = result.positions?.[result.winnerId];
  if (!winner) return null;
  const loserId = result.winnerId === result.fromTeamId ? result.toTeamId : result.fromTeamId;
  if (winner.after < winner.before) {
    return { type: 'climb', winner: winner.after, loser: result.positions[loserId]?.after };
  }
  return winner.before === 1 ? { type: 'defended' } : null;
}

export function recentResults(results, now = new Date(), days = 7) {
  return results
    .filter(r => now - time(r.enteredAt) <= days * DAY)
    .sort((a, b) => time(b.enteredAt) - time(a.enteredAt));
}

export function splitMatches(matches, now = new Date()) {
  const upcoming = matches
    .filter(m => m.status === 'accepted' && m.scheduledAt && toDate(m.scheduledAt) >= now)
    .sort((a, b) => time(a.scheduledAt) - time(b.scheduledAt));
  const pending = matches
    .filter(m => m.status === 'pending')
    .sort((a, b) => time(a.requestedAt) - time(b.requestedAt));
  return { upcoming, pending };
}
