import { daysLeft, formatShort } from '../../lib/match';

export default function UpcomingPanel({ upcoming, pending, rankOf }) {
  const [next, ...later] = upcoming;
  const named = (id, name) => (rankOf[id] ? `#${rankOf[id]} ${name}` : name);

  if (!next && pending.length === 0) return <div className="card empty">Henüz planlanmış bir maç yok.</div>;

  return (
    <div className="stack lg">
      {next && (
        <article className="card featured stack lg">
          <div className="row">
            <span className="eyebrow">Sıradaki maç</span>
            <span className="mono">{formatShort(next.scheduledAt)}</span>
          </div>
          <div className="versus">
            <div>
              {rankOf[next.fromTeamId] && <span className="pill mono">#{rankOf[next.fromTeamId]}</span>}
              <h3>{next.fromTeamName}</h3>
            </div>
            <span className="mono">VS</span>
            <div>
              {rankOf[next.toTeamId] && <span className="pill mono">#{rankOf[next.toTeamId]}</span>}
              <h3>{next.toTeamName}</h3>
            </div>
          </div>
          {next.woRequested && <span className="pill danger">WO talep edildi</span>}
        </article>
      )}

      {later.length + pending.length > 0 && (
        <section className="stack">
          <h2 className="label">Diğer maçlar</h2>
          <div className="list-card">
            {later.map(m => (
              <div key={m.id} className="stack">
                <div className="row">
                  <span className="mono">{formatShort(m.scheduledAt)}</span>
                  <span className={'pill ' + (m.woRequested ? 'danger' : 'good')}>{m.woRequested ? 'WO talep edildi' : 'Onaylandı'}</span>
                </div>
                <h3>{named(m.fromTeamId, m.fromTeamName)} vs {named(m.toTeamId, m.toTeamName)}</h3>
              </div>
            ))}
            {pending.map(m => {
              const left = daysLeft(m.requestedAt);
              return (
                <div key={m.id} className="stack">
                  <div className="row">
                    <span className="label warn">Tarih bekleniyor</span>
                    <span className="muted">{m.woRequested ? 'WO talep edildi' : left > 0 ? `${left} gün kaldı` : 'Süre doldu'}</span>
                  </div>
                  <h3>{named(m.fromTeamId, m.fromTeamName)} vs {named(m.toTeamId, m.toTeamName)}</h3>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
