import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy, addDoc, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../Firebase';
import '../styles/theme.css';

export default function Challenge() {
  const [teams, setTeams] = useState([]);
  const [myTeam, setMyTeam] = useState(null);
  const [eligibleTargets, setEligibleTargets] = useState([]);
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [requests, setRequests] = useState([]);
  const [view, setView] = useState('select-team');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [acceptingRequest, setAcceptingRequest] = useState(null);
  const [matchDate, setMatchDate] = useState('');
  const [matchHour, setMatchHour] = useState('');
  const [matchMin, setMatchMin] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'teams'), orderBy('position', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTeams(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'matchRequests'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRequests(data);
    });
    return unsubscribe;
  }, []);

  function getEligibleTargets(team, allTeams) {
    const allActiveTeams = allTeams.filter(t => t.status === 'active');
    const myActiveIndex = allActiveTeams.findIndex(t => t.id === team.id);
    if (myActiveIndex < 0) return [];
    // Nearest 5 available teams above (skip any already in a challenge).
    const targetsAbove = allActiveTeams
      .slice(0, myActiveIndex)
      .filter(t => !t.activeChallenge)
      .slice(-5);
    return targetsAbove.reverse();
  }

  function daysSince(timestamp) {
    if (!timestamp) return 0;
    const sent = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return Math.floor((new Date() - sent) / (1000 * 60 * 60 * 24));
  }

  function formatScheduled(ts) {
    if (!ts) return null;
    const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' saat ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function handleSelectMyTeam(team) {
    if (team.status !== 'active') return;
    setMyTeam(team);
    setEligibleTargets(getEligibleTargets(team, teams));
    setError('');
    setView('select-target');
  }

  async function handleSendChallenge() {
    if (!myTeam || !selectedTarget) return;
    setSending(true);
    setError('');
    try {
      await addDoc(collection(db, 'matchRequests'), {
        fromTeamId: myTeam.id,
        fromTeamName: myTeam.name,
        toTeamId: selectedTarget.id,
        toTeamName: selectedTarget.name,
        status: 'pending',
        requestedAt: serverTimestamp(),
        expiresAt: null,
        scheduledAt: null,
        woRequested: false,
        woRequestedBy: null,
        woRequestedAt: null,
      });
      await updateDoc(doc(db, 'teams', myTeam.id), { activeChallenge: 'pending' });
      await updateDoc(doc(db, 'teams', selectedTarget.id), { activeChallenge: 'pending' });
      setSuccess(selectedTarget.name + ' takımına teklif gönderildi!');
      setView('success');
    } catch (err) {
      setError('Bir hata oluştu. Lütfen tekrar deneyin.');
    }
    setSending(false);
  }

  async function handleConfirmAccept() {
    if (!matchDate || !matchHour || !matchMin) {
      setError('Maç için tarih ve saat belirleyin.');
      return;
    }
    const scheduledAt = new Date(matchDate + 'T' + matchHour + ':' + matchMin);
    try {
      await updateDoc(doc(db, 'matchRequests', acceptingRequest.id), {
        status: 'accepted',
        acceptedAt: serverTimestamp(),
        scheduledAt: scheduledAt,
      });
      await updateDoc(doc(db, 'teams', acceptingRequest.toTeamId), { activeChallenge: acceptingRequest.id });
      await updateDoc(doc(db, 'teams', acceptingRequest.fromTeamId), { activeChallenge: acceptingRequest.id });
      await addDoc(collection(db, 'auditLog'), {
        action: 'challenge_accepted',
        actor: acceptingRequest.toTeamName,
        targetId: acceptingRequest.id,
        payload: {
          from: acceptingRequest.fromTeamName,
          to: acceptingRequest.toTeamName,
          scheduledAt: scheduledAt.toISOString(),
        },
        createdAt: serverTimestamp(),
      });
      setAcceptingRequest(null);
      setMatchDate('');
      setMatchHour('');
      setMatchMin('');
      setSuccess('Maç teklifi kabul edildi. Maç ' + formatScheduled({ seconds: scheduledAt.getTime() / 1000 }) + ' tarihinde oynanacak.');
      setView('success');
    } catch (err) {
      setError('Bir hata oluştu. Lütfen tekrar deneyin.');
    }
  }

  async function handleRequestWO(request) {
    try {
      await updateDoc(doc(db, 'matchRequests', request.id), {
        woRequested: true,
        woRequestedBy: request.fromTeamId,
        woRequestedByName: request.fromTeamName,
        woRequestedAt: serverTimestamp(),
        woReason: 'no_date_set',
      });
      await addDoc(collection(db, 'auditLog'), {
        action: 'wo_requested',
        actor: request.fromTeamName,
        targetId: request.id,
        payload: { from: request.fromTeamName, to: request.toTeamName, reason: 'Teklif edilen takım 3 gün içinde bir tarih belirlemedi.' },
        createdAt: serverTimestamp(),
      });
      setSuccess('WO talebi gönderildi. Admin geri dönüş sağlayacaktır.');
      setView('success');
    } catch (err) {
      setError('Bir hata oluştu. Lütfen tekrar deneyin.');
    }
  }

  const pendingIncoming = myTeam
    ? requests.filter(r => r.toTeamId === myTeam.id && r.status === 'pending')
    : [];

  const mySentChallenges = myTeam
    ? requests.filter(r => r.fromTeamId === myTeam.id && r.status === 'pending')
    : [];

  const myActiveChallenge = myTeam
    ? requests.find(r => (r.fromTeamId === myTeam.id || r.toTeamId === myTeam.id) && ['pending', 'accepted'].includes(r.status))
    : null;

  const hasAnyActive = myTeam
    ? requests.some(r => (r.fromTeamId === myTeam.id || r.toTeamId === myTeam.id) && ['pending', 'accepted'].includes(r.status))
    : false;

  const shell = children => (
    <div className="defi"><div className="page narrow">{children}</div></div>
  );

  if (loading) return shell(<div className="card empty">Yükleniyor...</div>);

  const option = (team, onClick, selected) => (
    <button type="button" key={team.id} onClick={onClick} className={'option' + (selected ? ' selected' : '')}>
      <span className="num">{team.position}</span>
      {team.name}
    </button>
  );

  return shell(
    <>
      <header className="stack">
        <a href="/" className="back">← Sıralamalara geri dön</a>
        <h1>{acceptingRequest ? 'Maç saati belirle' : 'Maç Teklifi'}</h1>
        <p className="muted">
          {acceptingRequest ? 'Maçı kabul etmeden önce bir tarih ve saat seçin.' : 'Maç teklifi gönderin veya tekliflere yanıt verin.'}
        </p>
      </header>

      {error && <div className="alert error" role="alert">{error}</div>}

      {view === 'success' && (
        <div className="card featured stack lg">
          <h3 className="accent">{success}</h3>
          <a href="/" className="btn primary">Sıralamalara geri dön →</a>
        </div>
      )}

      {acceptingRequest && (
        <div className="stack lg">
          <div className="card raised stack">
            <span className="muted">Maç teklifi aldığınız takım:</span>
            <h3>{acceptingRequest.fromTeamName}</h3>
            <p className="muted warn">⚠ Maç tarihini 3 gün içinde belirlemeniz gerekiyor, aksi takdirde rakip WO talep edebilir.</p>
          </div>

          <label className="field">
            <span className="label">Maç Tarihi</span>
            <input type="date" className="input" value={matchDate} onChange={e => setMatchDate(e.target.value)} min={new Date().toISOString().split('T')[0]} />
          </label>

          <div className="field">
            <span className="label">Maç Saati</span>
            <div className="row">
              <select className="input" aria-label="Saat" value={matchHour} onChange={e => setMatchHour(e.target.value)}>
                <option value=''>Saat</option>
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</option>
                ))}
              </select>
              <select className="input" aria-label="Dakika" value={matchMin} onChange={e => setMatchMin(e.target.value)}>
                <option value=''>Dakika</option>
                {['00', '15', '30', '45'].map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          <div className="stack">
            <button type="button" className="btn primary block" onClick={handleConfirmAccept}>Teklifi Kabul Et</button>
            <button type="button" className="btn block" onClick={() => { setAcceptingRequest(null); setError(''); }}>İptal</button>
          </div>
        </div>
      )}

      {!acceptingRequest && view === 'select-team' && (
        <div className="stack">
          <p className="label">Hangi takımdasın?</p>
          {teams.filter(t => t.status === 'active').map(team => option(team, () => handleSelectMyTeam(team)))}
        </div>
      )}

      {!acceptingRequest && view === 'select-target' && myTeam && (
        <div className="stack lg">
          <div className="card raised stack">
            <span className="label">Oynayan takım</span>
            <h3>{myTeam.name} (#{myTeam.position})</h3>

            {myActiveChallenge ? (() => {
              const isSender = myActiveChallenge.fromTeamId === myTeam.id;
              const opponent = isSender ? myActiveChallenge.toTeamName : myActiveChallenge.fromTeamName;
              const days = daysSince(myActiveChallenge.requestedAt);
              const scheduled = myActiveChallenge.scheduledAt ? formatScheduled(myActiveChallenge.scheduledAt) : null;
              const daysLeft = 3 - days;
              const accepted = myActiveChallenge.status === 'accepted';
              return (
                <div className="stack">
                  <span className="muted">Aktif maçınız</span>
                  <p>{isSender ? 'Maç teklifini gönderdiğiniz takım:' : 'Size maç teklifi gönderen takım:'} <b>{opponent}</b></p>
                  <p className={accepted ? 'accent' : 'warn'}>
                    {myActiveChallenge.status === 'pending' ? '⏳ Tarih belirlenmesi bekleniyor' : '✅ Teklif kabul edildi. Maç tarihi belirlendi.'}
                  </p>
                  {scheduled && <p className="mono accent">📅 {scheduled}</p>}
                  {myActiveChallenge.status === 'pending' && isSender && days >= 3 && !myActiveChallenge.woRequested && (
                    <p className="muted danger">⚠ Teklifiniz üzerinden {days} gün geçti — aşağıdan WO talebi isteyebilirsiniz.</p>
                  )}
                  {myActiveChallenge.status === 'pending' && isSender && days < 3 && (
                    <p className="muted warn">{opponent} tarih belirlemesi için kalan gün: {daysLeft}</p>
                  )}
                  {myActiveChallenge.status === 'pending' && !isSender && (
                    <p className="muted warn">⚠ Maç tarihi belirlemen gerekiyor — {daysLeft > 0 ? daysLeft + ' gün kaldı' : 'süre doldu.'}</p>
                  )}
                  {myActiveChallenge.woRequested && <p className="muted danger">🔴 WO talep edildi — admin incelemesi bekleniyor.</p>}
                </div>
              );
            })() : (
              <span className="muted">Henüz maç teklifi yok.</span>
            )}
          </div>

          {pendingIncoming.length > 0 && (
            <div className="stack">
              <p className="label">Gelen teklifler</p>
              {pendingIncoming.map(req => {
                const daysLeft = 3 - daysSince(req.requestedAt);
                return (
                  <div key={req.id} className="card featured stack">
                    <h3>{req.fromTeamName} seninle maç yapmak istiyor.</h3>
                    <p className={'muted ' + (daysLeft <= 1 ? 'danger' : 'warn')}>
                      ⚠ {daysLeft > 0 ? 'Maç tarihi belirlemen için ' + daysLeft + ' gün kaldı.' : 'Teklif süresi doldu — teklif eden takım WO talep edebilir.'}
                    </p>
                    <button type="button" className="btn primary" onClick={() => { setAcceptingRequest(req); setError(''); }}>Tarih belirle ve kabul et</button>
                  </div>
                );
              })}
            </div>
          )}

          {mySentChallenges.length > 0 && (
            <div className="stack">
              <p className="label">Gönderdiğiniz teklifler</p>
              {mySentChallenges.map(req => {
                const days = daysSince(req.requestedAt);
                const canRequestWO = days >= 3 && !req.woRequested;
                return (
                  <div key={req.id} className="card stack">
                    <h3>{req.toTeamName} takımının tarih belirlemesi bekleniyor</h3>
                    <p className={'muted' + (days >= 3 ? ' danger' : '')}>
                      {days === 0 ? 'Bugün gönderildi.' : days + ' gün önce gönderildi.'}
                      {days >= 3 && !req.woRequested && ' — Teklif süresi doldu'}
                      {req.woRequested && ' — WO talep edildi, admin incelemesi bekleniyor.'}
                    </p>
                    {canRequestWO && <button type="button" className="btn danger-fill" onClick={() => handleRequestWO(req)}>WO talep et</button>}
                  </div>
                );
              })}
            </div>
          )}

          {!hasAnyActive && (
            <div className="stack">
              <p className="label">Rakibini belirle</p>
              {eligibleTargets.length === 0 ? (
                <div className="card empty">Maç teklifi edebileceğiniz bir takım yok. Sıralamada 1. olabilirsiniz veya üstünüzdeki tüm takımlar pasif durumda olabilir.</div>
              ) : (
                eligibleTargets.map(team => option(team, () => setSelectedTarget(team), selectedTarget?.id === team.id))
              )}
              {selectedTarget && (
                <>
                  <button type="button" className="btn primary block" onClick={handleSendChallenge} disabled={sending}>
                    {sending ? 'Gönderiliyor...' : selectedTarget.name + ' takımına maç teklifi gönder'}
                  </button>
                  <button type="button" className="btn block" onClick={() => { setMyTeam(null); setView('select-team'); setSelectedTarget(null); }}>Geri</button>
                </>
              )}
            </div>
          )}

          {hasAnyActive && pendingIncoming.length === 0 && (
            <div className="card empty">Aktif bir maçınız var — yeni teklif göndermek için mevcut maçınızın tamamlanması gerekmektedir.</div>
          )}
        </div>
      )}
    </>
  );
}
