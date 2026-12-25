import { useState } from 'react';
import Icon from '../Icon';
import { formatShort } from '../../lib/match';

function subline(team, record, next) {
  if (team.status !== 'active') return <p className="muted warn">Pasif — maç teklifine kapalı</p>;
  const score = `${record?.w ?? 0}G - ${record?.l ?? 0}M`;
  if (next) return <p className="muted">{score} · {formatShort(next.scheduledAt)}</p>;
  if (team.activeChallenge) {
    return <p className="muted warn"><Icon name="bolt" /> Teklif edilen veya planlanan maç var</p>;
  }
  return <p className="muted">{score} · Teklife açık</p>;
}

export default function LadderList({ teams, records, upcoming }) {
  const [showArchived, setShowArchived] = useState(false);
  const active = teams.filter(t => t.status !== 'archived');
  const archived = teams.filter(t => t.status === 'archived');

  if (active.length === 0) return <div className="card empty">Henüz takım yok</div>;

  return (
    <div className="stack">
      {active.map((team, index) => {
        const leader = index === 0 && team.status === 'active';
        const next = upcoming.find(m => m.fromTeamId === team.id || m.toTeamId === team.id);
        return (
          <div key={team.id} className={'team-row' + (leader ? ' lead' : '') + (team.status !== 'active' ? ' inactive' : '')}>
            <span className={'num' + (index === 0 ? ' lead' : '')}>{team.position}</span>
            <div>
              <h3>{team.name}</h3>
              {subline(team, records[team.id], next)}
            </div>
            {leader && <span className="label accent">Lider</span>}
            {team.status !== 'active' && <span className="pill warn">Pasif</span>}
          </div>
        );
      })}

      {archived.length > 0 && (
        <>
          <button type="button" className="btn block" aria-expanded={showArchived} onClick={() => setShowArchived(v => !v)}>
            {showArchived ? 'Arşivlenmiş takımları gizle' : 'Arşivlenmiş takımları göster'} ({archived.length})
          </button>
          {showArchived && (
            <>
              <p className="muted">Bu takımlar artık oynamıyor — sıralama tablosunda yer almaz.</p>
              {archived.map(team => (
                <div key={team.id} className="team-row inactive">
                  <div><h3>{team.name}</h3></div>
                  <span className="pill">Arşiv</span>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
