import test from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, records, rankPositions, recentResults, splitMatches, resultNote } from '../src/lib/match.js';

const NOW = new Date('2026-12-25T12:00:00Z');
const ago = d => ({ seconds: (NOW.getTime() - d * 86400000) / 1000 });
const teams = [1, 2, 3, 4].map(n => ({ id: 't' + n, position: n }));

test('days left counts down from 3 and goes to 0 or below when expired', () => {
  assert.equal(daysLeft(ago(0), NOW), 3);
  assert.equal(daysLeft(ago(2.5), NOW), 1);
  assert.equal(daysLeft(ago(5), NOW), -2);
  assert.equal(daysLeft(null, NOW), 3);
});

test('records take the loser from the two sides, ignoring ties', () => {
  const r = records([
    { fromTeamId: 't1', toTeamId: 't2', winnerId: 't2', loserId: 't2' },
    { fromTeamId: 't1', toTeamId: 't2', winnerId: null },
  ]);
  assert.deepEqual(r, { t2: { w: 1, l: 0 }, t1: { w: 0, l: 1 } });
});

test('a winner from below takes the loser place and the loser drops one', () => {
  assert.deepEqual(rankPositions(teams, 't4', 't2', true), {
    t4: { before: 4, after: 2 }, t2: { before: 2, after: 3 },
  });
});

test('positions stay when the ladder does not move', () => {
  assert.deepEqual(rankPositions(teams, 't1', 't3', true).t1, { before: 1, after: 1 });
  assert.deepEqual(rankPositions(teams, 't4', 't2', false).t4, { before: 4, after: 4 });
  assert.equal(rankPositions(teams, 'gone', 't2', true), null);
});

test('recent results keep the last 7 days, newest first', () => {
  const list = recentResults([{ id: 'a', enteredAt: ago(6) }, { id: 'b', enteredAt: ago(8) }, { id: 'c', enteredAt: ago(1) }], NOW);
  assert.deepEqual(list.map(r => r.id), ['c', 'a']);
});

test('upcoming holds future accepted matches soonest first, pending oldest first', () => {
  const { upcoming, pending } = splitMatches([
    { id: 'late', status: 'accepted', scheduledAt: ago(-3) },
    { id: 'past', status: 'accepted', scheduledAt: ago(1) },
    { id: 'soon', status: 'accepted', scheduledAt: ago(-1) },
    { id: 'new', status: 'pending', requestedAt: ago(1) },
    { id: 'old', status: 'pending', requestedAt: ago(2) },
  ], NOW);
  assert.deepEqual(upcoming.map(m => m.id), ['soon', 'late']);
  assert.deepEqual(pending.map(m => m.id), ['old', 'new']);
});

test('result note reports a climb, a defended lead, or nothing for old results', () => {
  const base = { fromTeamId: 'a', toTeamId: 'b', winnerId: 'a' };
  assert.deepEqual(resultNote({ ...base, positions: { a: { before: 4, after: 2 }, b: { before: 2, after: 3 } } }),
    { type: 'climb', winner: 2, loser: 3 });
  assert.deepEqual(resultNote({ ...base, positions: { a: { before: 1, after: 1 }, b: { before: 2, after: 2 } } }),
    { type: 'defended' });
  assert.equal(resultNote(base), null);
});
