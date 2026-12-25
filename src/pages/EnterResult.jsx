import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, getDocs, orderBy, addDoc, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../Firebase';
import '../styles/theme.css';
import { rankPositions } from '../lib/match';

export default function EnterResult() {
  const [matches, setMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [view, setView] = useState('select-match');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [set1, setSet1] = useState({ team1: '', team2: '' });
  const [set2, setSet2] = useState({ team1: '', team2: '' });
  const [set3, setSet3] = useState({ team1: '', team2: '' });
  const [matchResult, setMatchResult] = useState('winner');
  const [winnerId, setWinnerId] = useState('');
  const [onlyOneSet, setOnlyOneSet] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'matchRequests'), where('status', '==', 'accepted'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMatches(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  function formatScheduled(ts) {
    if (!ts) return null;
    const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' saat ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function set1Winner() {
    const a = parseInt(set1.team1), b = parseInt(set1.team2);
    if (isNaN(a) || isNaN(b)) return null;
    if (a > b) return 'team1';
    if (b > a) return 'team2';
    return 'tie';
  }

  function set2Winner() {
    const a = parseInt(set2.team1), b = parseInt(set2.team2);
    if (isNaN(a) || isNaN(b)) return null;
    if (a > b) return 'team1';
    if (b > a) return 'team2';
    return 'tie';
  }

  const isTiebreak = set1Winner() !== null && set1Winner() !== 'tie' &&
    set2Winner() !== null && set2Winner() !== 'tie' &&
    set1Winner() !== set2Winner() && !onlyOneSet;

  const isTie = matchResult === 'tie';

  const isAbandonedSplit = !onlyOneSet &&
    set1Winner() !== null && set1Winner() !== 'tie' &&
    set2Winner() !== null && set2Winner() !== 'tie' &&
    set1Winner() !== set2Winner() &&
    !set3.team1 && !set3.team2;

  const hasClearWinner = !isTie && winnerId &&
    (onlyOneSet || (set1Winner() !== null && set2Winner() !== null && !isAbandonedSplit));

  async function recalculateLadder(winnerId, loserId, matchId) {
    const teamsSnapshot = await getDocs(query(collection(db, 'teams'), orderBy('position', 'asc')));
    const allTeams = teamsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const match = matches.find(m => m.id === matchId);
    const winnerTeam = allTeams.find(t => t.id === winnerId);
    const loserTeam = allTeams.find(t => t.id === loserId);
    if (!winnerTeam || !loserTeam || !match) return;
    const winnerPos = winnerTeam.position;
    const loserPos = loserTeam.position;
    const challengerIsWinner = winnerId === match.fromTeamId;
    if (challengerIsWinner && winnerPos > loserPos) {
      const updates = [];
      allTeams.forEach(t => {
        if (t.position >= loserPos && t.position < winnerPos && t.id !== winnerId) {
          updates.push(updateDoc(doc(db, 'teams', t.id), { position: t.position + 1 }));
        }
      });
      updates.push(updateDoc(doc(db, 'teams', winnerId), { position: loserPos }));
      await Promise.all(updates);
    }
  }

  async function handleSubmit() {
    setError('');
    if (!set1.team1 || !set1.team2) { setError('Set 1 skorlarını giriniz.'); return; }
    if (isTiebreak && (!set3.team1 || !set3.team2)) { setError('Tiebreak skorlarını giriniz.'); return; }
    if (matchResult === 'winner' && !winnerId) { setError('Kazananı seçiniz.'); return; }

    let score = set1.team1 + '-' + set1.team2;
    if (!onlyOneSet && set2.team1 && set2.team2) score += ', ' + set2.team1 + '-' + set2.team2;
    if (isTiebreak && set3.team1 && set3.team2) score += ', ' + set3.team1 + '-' + set3.team2 + ' (TB)';
    if (isTie) score += ' (Berabere)';
    if (isAbandonedSplit) score += ' (Tamamlanmadı)';

    setSubmitting(true);
    const loserId = isTie || isAbandonedSplit ? null : (winnerId === selectedMatch.fromTeamId ? selectedMatch.toTeamId : selectedMatch.fromTeamId);

    try {
      // Read the ladder before it moves, so the result can record the rank change.
      let positions = null;
      if (loserId) {
        const snap = await getDocs(collection(db, 'teams'));
        const teams = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        positions = rankPositions(teams, winnerId, loserId, hasClearWinner && winnerId === selectedMatch.fromTeamId);
      }
      await addDoc(collection(db, 'results'), {
        ...(positions && { positions }),
        matchId: selectedMatch.id,
        fromTeamId: selectedMatch.fromTeamId,
        toTeamId: selectedMatch.toTeamId,
        fromTeamName: selectedMatch.fromTeamName,
        toTeamName: selectedMatch.toTeamName,
        score,
        winnerId: isTie || isAbandonedSplit ? null : winnerId,
        loserId,
        isTie: isTie || isAbandonedSplit,
        enteredAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'matchRequests', selectedMatch.id), {
        status: 'completed', completedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'teams', selectedMatch.fromTeamId), { activeChallenge: null });
      await updateDoc(doc(db, 'teams', selectedMatch.toTeamId), { activeChallenge: null });

      if (hasClearWinner && winnerId && loserId) {
        await recalculateLadder(winnerId, loserId, selectedMatch.id);
      }

      await addDoc(collection(db, 'matchHistory'), {
        team1Id: selectedMatch.fromTeamId, team2Id: selectedMatch.toTeamId,
        team1Name: selectedMatch.fromTeamName, team2Name: selectedMatch.toTeamName,
        winnerId: isTie || isAbandonedSplit ? null : winnerId,
        loserId, isTie: isTie || isAbandonedSplit, score,
        playedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'auditLog'), {
        action: 'result_entered', actor: 'player', targetId: selectedMatch.id,
        payload: { fromTeamName: selectedMatch.fromTeamName, toTeamName: selectedMatch.toTeamName, score, isTie: isTie || isAbandonedSplit },
        createdAt: serverTimestamp(),
      });

      setView('success');
    } catch (err) {
      console.error(err);
      if (err.code === 'permission-denied') {
        setError('Bu maç için sonuç önceden sisteme girildi.');
      } else {
        setError('Bir hata oluştu. Lütfen tekrar deneyin.');
      }
    }
    setSubmitting(false);
  }

  const shell = children => (
    <div className="defi"><div className="page narrow">{children}</div></div>
  );

  if (loading) return shell(<div className="card empty">Yükleniyor...</div>);

  const title = match => (
    <h3 className="match-title">{match.fromTeamName}<span className="vs">vs</span>{match.toTeamName}</h3>
  );
  const choice = (selected, onClick, children) => (
    <button type="button" className={'option center' + (selected ? ' selected' : '')} aria-pressed={selected} onClick={onClick}>{children}</button>
  );
  const nameOf = side => (side === 'team1' ? selectedMatch.fromTeamName : selectedMatch.toTeamName);
  const setRow = (label, value, setValue, outcome, { disabled = false, max = 7 } = {}) => (
    <div className="score-grid">
      <span className="label">{label}</span>
      {['team1', 'team2'].map(side => (
        <input key={side} type="number" inputMode="numeric" min="0" max={max} className="input score" disabled={disabled}
          aria-label={label + ' ' + nameOf(side)} value={value[side]} onChange={e => setValue({ ...value, [side]: e.target.value })} />
      ))}
      <span className={'muted' + (outcome && outcome !== 'tie' ? ' accent' : '')}>
        {outcome === 'tie' ? 'Berabere' : outcome ? nameOf(outcome) + ' kazandı' : ''}
      </span>
    </div>
  );

  return shell(
    <>
      <header className="stack">
        <a href="/" className="back">← Sıralamalara geri dön</a>
        <h1>Sonuç <span className="accent">Bildir</span></h1>
        <p className="muted">Skor girişlerinde bir hata yaptıysanız, lütfen admin ile iletişime geçiniz</p>
      </header>

      {error && <div className="alert error" role="alert">{error}</div>}

      {view === 'success' && (
        <div className="card featured stack lg">
          <h3 className="accent">🎾 Sonuç girildi!</h3>
          <p className="muted">{isTie || isAbandonedSplit ? 'Sıralama değişmedi.' : 'Sıralama güncellendi.'}</p>
          <a href="/" className="btn primary">Sıralamalara geri dön</a>
        </div>
      )}

      {view === 'select-match' && (
        <div className="stack">
          <p className="label">Maçınızı Seçin</p>
          {matches.length === 0 ? (
            <div className="card empty">
              <p>Aktif maç yok.</p>
              <p className="muted">Sonuç girilebilmesi için maç teklifinin kabul edilmesi gerekmektedir.</p>
            </div>
          ) : (
            matches.map(match => (
              <button type="button" key={match.id} className="option center"
                onClick={() => {
                  setSelectedMatch(match);
                  setView('enter-result');
                  setWinnerId('');
                  setMatchResult('winner');
                  setOnlyOneSet(false);
                  setSet1({ team1: '', team2: '' });
                  setSet2({ team1: '', team2: '' });
                  setSet3({ team1: '', team2: '' });
                }}>
                {title(match)}
                <span className="muted">{match.scheduledAt ? '📅 ' + formatScheduled(match.scheduledAt) : 'Maç ayarlandı — sonuç bekleniyor'}</span>
              </button>
            ))
          )}
        </div>
      )}

      {view === 'enter-result' && selectedMatch && (
        <div className="stack lg">
          <div className="card raised stack">
            <span className="label">Maç</span>
            {title(selectedMatch)}
            {selectedMatch.scheduledAt && <p className="mono accent">📅 {formatScheduled(selectedMatch.scheduledAt)}</p>}
          </div>

          <div className="stack">
            <p className="label">Maç Sonucu</p>
            <div className="row">
              {choice(matchResult === 'winner', () => { setMatchResult('winner'); setWinnerId(''); }, '🏆 Kazanan var')}
              {choice(isTie, () => { setMatchResult('tie'); setWinnerId(''); }, '🤝 Berabere')}
            </div>
            {isTie && <div className="alert">Skor eşitse sıralama değişmez.</div>}
            {isAbandonedSplit && matchResult === 'winner' && <div className="alert warn">⚠ 1-1 berabere, tiebreak oynanmadı — sıralama değişmeyecek.</div>}
          </div>

          <div className="stack">
            <div className="row">
              <p className="label">Set Skorları</p>
              <button type="button" className={'pill' + (onlyOneSet ? ' warn' : '')} aria-pressed={onlyOneSet}
                onClick={() => { setOnlyOneSet(!onlyOneSet); setSet2({ team1: '', team2: '' }); setSet3({ team1: '', team2: '' }); }}>
                {onlyOneSet ? '✓ Tek set' : 'Tek set mi?'}
              </button>
            </div>
            <p className="muted">{onlyOneSet ? 'Sadece 1 set oynandı.' : "En fazla 2 set. 1-1 berabere kalınırsa tiebreak oynanır (10'a ilk ulaşan kazanır)."}</p>
            <div className="score-grid">
              <span />
              <span className="muted">{selectedMatch.fromTeamName.split(' ')[0]}</span>
              <span className="muted">{selectedMatch.toTeamName.split(' ')[0]}</span>
            </div>
            {setRow('S1', set1, setSet1, set1Winner())}
            {!onlyOneSet && setRow('S2', set2, setSet2, set2Winner(), { disabled: !set1Winner() })}
            {isTiebreak && (
              <>
                <div className="alert warn">⚡ Setler 1-1 berabere, tiebreak skorlarını girin.</div>
                {setRow('TB', set3, setSet3, null, { max: 10 })}
              </>
            )}
          </div>

          {matchResult === 'winner' && !isAbandonedSplit && (
            <div className="stack">
              <p className="label">Kazanan</p>
              <div className="row">
                {[[selectedMatch.fromTeamId, selectedMatch.fromTeamName], [selectedMatch.toTeamId, selectedMatch.toTeamName]].map(([id, name]) => (
                  <button type="button" key={id} className={'option center' + (winnerId === id ? ' selected' : '')} aria-pressed={winnerId === id} onClick={() => setWinnerId(id)}>
                    {winnerId === id && <span>🏆</span>}
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="stack">
            <button type="button" className="btn primary block" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Gönderiliyor...' : isTie ? 'Berabere olarak kaydet' : isAbandonedSplit ? 'Tamamlanmadı olarak kaydet' : 'Gönder'}
            </button>
            <button type="button" className="btn block" onClick={() => { setSelectedMatch(null); setView('select-match'); setError(''); }}>Geri</button>
          </div>
        </div>
      )}
    </>
  );
}
