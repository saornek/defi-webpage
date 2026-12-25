import Icon from '../Icon';
import { resultNote, toDate } from '../../lib/match';

function Badge({ result, note }) {
  if (result.isWO) return <span className="pill warn">WO</span>;
  if (note?.type === 'climb') return <span className="pill good"><Icon name="up" /> Yeni sıra: #{note.winner}</span>;
  if (note?.type === 'defended') return <span className="label">Liderlik korundu</span>;
  return null;
}

export default function ResultsPanel({ results }) {
  return (
    <div className="stack">
      <div className="row">
        <h2>Son sonuçlar</h2>
        <span className="muted">Son 7 gün</span>
      </div>
      {results.length === 0 && <div className="card empty">Son 7 günde girilen sonuç yok.</div>}
      {results.map(r => {
        const note = resultNote(r);
        const winner = r.winnerId && (r.winnerId === r.fromTeamId ? r.fromTeamName : r.toTeamName);
        const loser = winner && (r.winnerId === r.fromTeamId ? r.toTeamName : r.fromTeamName);
        return (
          <article key={r.id} className="card raised stack">
            <div className="row">
              <span className="muted">{toDate(r.enteredAt)?.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              <Badge result={r} note={note} />
            </div>
            <div className="row">
              <div>
                <h3>{r.fromTeamName} – {r.toTeamName}</h3>
                <p className="muted">
                  {winner ? `Kazanan: ${winner}` : 'Berabere'}
                  {note?.type === 'climb' && note.loser && ` · ${loser} yeni sırası: #${note.loser}`}
                </p>
              </div>
              <span className="mono accent">{r.score}</span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
