import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../Firebase';
import '../styles/theme.css';

export default function Schedule() {
  const [matches, setMatches] = useState([]);
  const [results, setResults] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('upcoming');

  useEffect(() => {
    const unsub1 = onSnapshot(collection(db, 'matchRequests'), snap => {
      setMatches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    const unsub2 = onSnapshot(collection(db, 'results'), snap => {
      setResults(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsub3 = onSnapshot(collection(db, 'teams'), snap => {
      setTeams(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  function formatDate(ts) {
    if (!ts) return null;
    const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    return {
      day: d.toLocaleDateString('tr-TR', { weekday: 'short' }),
      date: d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }),
      time: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
      isPast: d < new Date(),
      raw: d,
    };
  }

  function getResult(matchId) {
    return results.find(r => r.matchId === matchId);
  }

  const now = new Date();

  const upcoming = matches
    .filter(m => m.status === 'accepted' && m.scheduledAt)
    .filter(m => {
      const d = m.scheduledAt.seconds ? new Date(m.scheduledAt.seconds * 1000) : new Date(m.scheduledAt);
      return d >= now;
    })
    .sort((a, b) => (a.scheduledAt.seconds || 0) - (b.scheduledAt.seconds || 0));

  const pending = matches
    .filter(m => m.status === 'pending')
    .sort((a, b) => (a.requestedAt?.seconds || 0) - (b.requestedAt?.seconds || 0));

  const completed = matches
    .filter(m => m.status === 'completed' || m.status === 'cancelled')
    .sort((a, b) => (b.completedAt?.seconds || b.declinedAt?.seconds || 0) - (a.completedAt?.seconds || a.declinedAt?.seconds || 0));

  const shell = children => (
    <div className="defi"><div className="page narrow">{children}</div></div>
  );

  if (loading) return shell(<div className="card empty">Yükleniyor...</div>);

  const shown = filter === 'upcoming' ? upcoming : filter === 'pending' ? pending : completed;
  const filters = [['upcoming', 'Gelecek', upcoming], ['pending', 'Tarih Bekleyen', pending], ['completed', 'Tamamlanan', completed]];
  const title = match => (
    <h3 className="match-title">{match.fromTeamName}<span className="vs">vs</span>{match.toTeamName}</h3>
  );

  return shell(
    <>
      <header className="stack">
        <a href="/" className="back">← Sıralamalara geri dön</a>
        <h1>Maç <span className="accent">Takvimi</span></h1>
        <p className="muted">Bütün Maçlar</p>
      </header>

      <div className="tabs">
        {filters.map(([id, label, list]) => (
          <button key={id} type="button" className="tab" aria-selected={filter === id} role="tab" onClick={() => setFilter(id)}>
            {label} <span className="mono">{list.length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="card empty">
          {filter === 'upcoming' && 'Henüz planlanmış bir maç yok.'}
          {filter === 'pending' && 'Tarih atanması beklenen herhangi bir maç yok.'}
          {filter === 'completed' && 'Henüz tamamlanmış maç yok.'}
        </div>
      ) : (
        <div className="stack">
          {shown.map(match => {
            const scheduled = match.scheduledAt ? formatDate(match.scheduledAt) : null;
            const requested = match.requestedAt ? formatDate(match.requestedAt) : null;
            const result = getResult(match.id);
            const isWO = result?.isWO || match.woRequested || false;
            const cancelled = match.status === 'cancelled' && !isWO;
            const winnerName = result?.winnerId ? (result.winnerId === match.fromTeamId ? match.fromTeamName : match.toTeamName) : null;

            return (
              <article key={match.id} className="card raised stack">
                {filter === 'upcoming' && scheduled && (
                  <>
                    <div className="row">
                      <span className="mono">{scheduled.day}, {scheduled.date}</span>
                      <span className="mono accent">{scheduled.time}</span>
                    </div>
                    {title(match)}
                    {match.woRequested && <span className="pill danger">WO talep edildi</span>}
                  </>
                )}

                {filter === 'pending' && (
                  <>
                    {title(match)}
                    <p className="muted">Teklif {requested ? requested.date : ''} tarihinde gönderildi — cevap bekleniyor.</p>
                  </>
                )}

                {filter === 'completed' && (
                  <>
                    <div className="row">
                      {title(match)}
                      {cancelled && <span className="pill danger">İptal</span>}
                      {isWO && <span className="pill warn">WO</span>}
                    </div>
                    {cancelled ? (
                      <p className="muted">Bu maç iptal edildi.</p>
                    ) : result ? (
                      <div className="row">
                        <span className="muted">{winnerName ? `🏆 Kazanan: ${winnerName}` : 'Berabere'}</span>
                        <span className="mono accent">{result.score}</span>
                      </div>
                    ) : (
                      <p className="muted">Sonuçlar daha girilmedi.</p>
                    )}
                    {scheduled && <p className="muted">Oynanma Tarihi: {scheduled.date}</p>}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
