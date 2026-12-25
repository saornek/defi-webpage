// Made-up data for the public demo. None of these teams or matches are real.
const DAY = 24 * 60 * 60;

export function createSeed() {
  const now = Math.floor(Date.now() / 1000);
  const at = (days) => ({ seconds: now + days * DAY, nanoseconds: 0 });

  const names = [
    'Net Ninjas', 'Topspin Twins', 'Lob Stars', 'Baseline Bandits', 'Slice Girls',
    'Drop Shot Duo', 'Volley Llamas', 'Ace Breakers', 'Deuce Juice', 'Love Fifteen',
    'Backhand Buddies', 'Rally Cats', 'Moonballers', 'Court Jesters',
  ];
  const teams = {};
  names.forEach((name, i) => {
    teams['t' + (i + 1)] = {
      name, position: i + 1, status: 'active', activeChallenge: null,
      lastChallengeAt: null, createdAt: at(-90),
    };
  });
  teams.t9.status = 'passive';
  teams.t15 = {
    name: 'Retired Rackets', position: 15, status: 'archived', activeChallenge: null,
    lastChallengeAt: null, createdAt: at(-200),
  };

  const request = (from, to, extra) => ({
    fromTeamId: from, fromTeamName: teams[from].name,
    toTeamId: to, toTeamName: teams[to].name,
    status: 'pending', requestedAt: at(-1), expiresAt: null, scheduledAt: null,
    woRequested: false, woRequestedBy: null, woRequestedAt: null,
    ...extra,
  });
  const matchRequests = {
    upcoming: request('t4', 't2', { status: 'accepted', requestedAt: at(-4), scheduledAt: at(3) }),
    overdue: request('t8', 't6', { status: 'accepted', requestedAt: at(-9), scheduledAt: at(-2) }),
    waiting: request('t7', 't5', {}),
    ignored: request('t10', 't3', { requestedAt: at(-5) }),
    played: request('t2', 't1', { status: 'completed', requestedAt: at(-20), scheduledAt: at(-14), completedAt: at(-14) }),
    cancelled: request('t6', 't4', { status: 'cancelled', requestedAt: at(-30), completedAt: at(-25) }),
  };
  for (const id of ['upcoming', 'overdue']) {
    const m = matchRequests[id];
    teams[m.fromTeamId].activeChallenge = id;
    teams[m.toTeamId].activeChallenge = id;
  }
  for (const id of ['waiting', 'ignored']) {
    const m = matchRequests[id];
    teams[m.fromTeamId].activeChallenge = 'pending';
    teams[m.toTeamId].activeChallenge = 'pending';
  }

  const played = {
    matchId: 'played', fromTeamId: 't2', toTeamId: 't1',
    fromTeamName: teams.t2.name, toTeamName: teams.t1.name,
    score: '4-6, 3-6', winnerId: 't1', loserId: 't2', isTie: false,
  };

  const result = (from, to, winnerId, score, days, positions) => ({
    matchId: 'earlier-' + from + to, fromTeamId: from, toTeamId: to,
    fromTeamName: teams[from].name, toTeamName: teams[to].name,
    score, winnerId, loserId: winnerId === from ? to : from, isTie: false,
    enteredAt: at(-days), positions,
  });

  return {
    admins: { 'demo-admin': {} },
    teams,
    matchRequests,
    results: {
      r1: { ...played, enteredAt: at(-14) },
      r2: result('t4', 't3', 't4', '6-4, 7-5', 1, { t4: { before: 4, after: 3 }, t3: { before: 3, after: 4 } }),
      r3: result('t2', 't1', 't1', '3-6, 2-6', 3, { t1: { before: 1, after: 1 }, t2: { before: 2, after: 2 } }),
    },
    matchHistory: {},
    auditLog: {
      a1: {
        action: 'result_entered', actor: 'player', targetId: 'played',
        payload: { fromTeamName: played.fromTeamName, toTeamName: played.toTeamName, score: played.score },
        createdAt: at(-14),
      },
    },
  };
}
