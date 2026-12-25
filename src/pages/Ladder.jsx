import { useEffect, useState, useSyncExternalStore } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../Firebase';
import Icon from '../components/Icon';
import Footer from '../components/home/Footer';
import LadderList from '../components/home/LadderList';
import ResultsPanel from '../components/home/ResultsPanel';
import UpcomingPanel from '../components/home/UpcomingPanel';
import { records, recentResults, splitMatches } from '../lib/match';
import '../styles/theme.css';
import '../styles/home.css';

const wide = window.matchMedia('(min-width: 1024px)');
const subscribeWide = onChange => {
  wide.addEventListener('change', onChange);
  return () => wide.removeEventListener('change', onChange);
};

function useCollection(source) {
  const [docs, setDocs] = useState(null);
  useEffect(() => onSnapshot(source, snap => setDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })))), [source]);
  return docs;
}

const teamsQuery = query(collection(db, 'teams'), orderBy('position', 'asc'));
const matchesRef = collection(db, 'matchRequests');
const resultsRef = collection(db, 'results');

export default function Ladder() {
  const teams = useCollection(teamsQuery);
  const matches = useCollection(matchesRef);
  const results = useCollection(resultsRef);
  const desktop = useSyncExternalStore(subscribeWide, () => wide.matches);
  const [tab, setTab] = useState('upcoming');

  const loading = !teams || !matches || !results;
  const { upcoming, pending } = splitMatches(matches ?? []);
  const recent = recentResults(results ?? []);
  const rankOf = Object.fromEntries((teams ?? []).filter(t => t.status !== 'archived').map(t => [t.id, t.position]));
  const activeCount = (teams ?? []).filter(t => t.status === 'active').length;

  const tabs = [
    { id: 'upcoming', label: 'Yaklaşan', count: upcoming.length + pending.length },
    { id: 'results', label: 'Sonuçlar', count: recent.length },
    ...(desktop ? [] : [{ id: 'ladder', label: 'Sıralama', count: activeCount }]),
  ];
  const current = desktop && tab === 'ladder' ? 'upcoming' : tab;
  const ladder = <LadderList teams={teams ?? []} records={records(results ?? [])} upcoming={upcoming} />;

  return (
    <div className="defi">
      <div className="page">
        <header className="stack">
          <span className="eyebrow"><span>Double ve <span lang="en">Mix</span></span></span>
          <h1 className="brand">Biz Bize Defi 2026</h1>
        </header>

        <nav className="home-actions" aria-label="Maç işlemleri">
          <a className="btn" href="/schedule"><Icon name="calendar" /> Takvim</a>
          <a className="btn primary" href="/challenge"><Icon name="bolt" /> Maç Teklifi</a>
          <a className="btn" href="/result"><Icon name="score" /> Sonuç Bildir</a>
        </nav>

        {loading ? (
          <div className="card empty">Yükleniyor...</div>
        ) : (
          <main className="home-main">
            <div className="stack lg">
              <div className="tabs" role="tablist" aria-label="Bölümler">
                {tabs.map(t => (
                  <button key={t.id} type="button" role="tab" id={'tab-' + t.id} aria-selected={current === t.id} aria-controls="home-panel" className="tab" onClick={() => setTab(t.id)}>
                    {t.label} <span className="mono">{t.count}</span>
                  </button>
                ))}
              </div>
              <div role="tabpanel" id="home-panel" aria-labelledby={'tab-' + current}>
                {current === 'upcoming' && <UpcomingPanel upcoming={upcoming} pending={pending} rankOf={rankOf} />}
                {current === 'results' && <ResultsPanel results={recent} />}
                {current === 'ladder' && ladder}
              </div>
            </div>

            {desktop && (
              <aside className="stack lg">
                <div className="row">
                  <h2 className="section-mark">Sıralama</h2>
                  <span className="muted">{activeCount} aktif takım</span>
                </div>
                {ladder}
              </aside>
            )}
          </main>
        )}

        <Footer />
      </div>
    </div>
  );
}
