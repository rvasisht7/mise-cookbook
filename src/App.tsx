import { useCallback, useEffect, useState } from 'react';
import { HashRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { TabBar } from './components/ui';
import { connect, type Phase } from './lib/account';
import { useStore } from './lib/store';
import Cookbook from './screens/Cookbook';
import Cooked from './screens/Cooked';
import Discover from './screens/Discover';
import Filters from './screens/Filters';
import Fridge from './screens/Fridge';
import Grocery from './screens/Grocery';
import Import from './screens/Import';
import LogFood from './screens/LogFood';
import RecipeView from './screens/RecipeView';
import Scan from './screens/Scan';
import Settings from './screens/Settings';
import Tracker from './screens/Tracker';
import { HouseholdSetup, SignIn } from './screens/Welcome';

/** Remount screens when their URL parameter changes, so old results never carry over. */
function Keyed({ C }: { C: () => JSX.Element }) {
  const params = useParams();
  return <C key={Object.values(params).join('/')} />;
}

const TAB_ROUTES = ['/', '/fridge', '/grocery', '/cookbook', '/track', '/filters'];

function OfflineNote() {
  const status = useStore((s) => s.syncStatus);
  if (status !== 'offline') return null;
  return <div role="status" style={{ position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 6px)', left: '50%', transform: 'translateX(-50%)', zIndex: 40, background: 'var(--ink)', color: '#fff', fontSize: 12, padding: '6px 12px', borderRadius: 14 }}>Offline · changes will sync when you’re back</div>;
}

function Shell() {
  const { pathname } = useLocation();
  return (
    <>
      <OfflineNote />
      <Routes>
        <Route path="/" element={<Discover />} />
        <Route path="/filters" element={<Filters />} />
        <Route path="/recipe/:id" element={<Keyed C={RecipeView} />} />
        <Route path="/cooked/:id" element={<Keyed C={Cooked} />} />
        <Route path="/fridge" element={<Fridge />} />
        <Route path="/grocery" element={<Grocery />} />
        <Route path="/scan/:mode" element={<Keyed C={Scan} />} />
        <Route path="/cookbook" element={<Cookbook />} />
        <Route path="/import" element={<Import />} />
        <Route path="/track" element={<Tracker />} />
        <Route path="/log" element={<LogFood />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Discover />} />
      </Routes>
      {TAB_ROUTES.includes(pathname) && <TabBar />}
    </>
  );
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [err, setErr] = useState('');
  const run = useCallback(() => {
    setPhase('loading');
    connect().then(setPhase).catch((e) => { setErr((e as Error).message); setPhase('error'); });
  }, []);
  useEffect(run, [run]);

  if (phase === 'loading') return <div className="empty" style={{ minHeight: '100dvh', justifyContent: 'center' }}><span className="spinner dark" />Loading your kitchen…</div>;
  if (phase === 'signed-out') return <SignIn onDone={run} />;
  if (phase === 'no-household') return <HouseholdSetup onDone={run} />;
  if (phase === 'error') return (
    <div className="empty" style={{ minHeight: '100dvh', justifyContent: 'center' }}>
      <b style={{ color: 'var(--ink)' }}>Couldn’t reach your kitchen</b><span className="small">{err}</span>
      <button className="btn dark" onClick={run}>Try again</button>
    </div>
  );
  return <HashRouter><Shell /></HashRouter>;
}
