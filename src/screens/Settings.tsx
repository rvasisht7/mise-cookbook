import { useRef, useState } from 'react';
import { HealthCard } from '../components/HealthCard';
import { BackHeader } from '../components/ui';
import { signOut, syncNow } from '../lib/account';
import { getBackend } from '../lib/backend';
import { askClaude } from '../lib/claude';
import { useStore } from '../lib/store';

const STATUS: Record<string, string> = { synced: 'Up to date', saving: 'Saving…', connecting: 'Connecting…', offline: 'Offline: changes are saved on this phone and will sync', error: 'Sync problem', local: 'This phone only' };

export default function Settings() {
  const s = useStore();
  const [st, setSt] = useState(s.settings);
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = () => {
    const stores = st.stores.map((x) => x.trim()).filter(Boolean);
    s.set({ settings: { ...st, stores, homeStore: stores.includes(st.homeStore) ? st.homeStore : stores[0] ?? '' } });
    setSaved(true); setTimeout(() => setSaved(false), 1500);
  };

  const test = async () => {
    save();
    setStatus('Testing…');
    try { const r = await askClaude('Reply with the single word: ready', [{ type: 'text', text: 'Are you there?' }], 10); setStatus(`Connected. Claude said “${r.trim()}”.`); }
    catch (e) { setStatus((e as Error).message); }
  };

  const exportData = () => {
    const raw = localStorage.getItem('mise-v1') ?? '{}';
    const data = JSON.parse(raw);
    if (data.state?.settings) { data.state.settings.apiKey = ''; data.state.settings.proxyToken = ''; } // never export secrets
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `opus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const importData = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (!data?.state) throw new Error('That isn’t a Opus backup file.');
      data.state.settings = { ...data.state.settings, apiKey: s.settings.apiKey, proxyToken: s.settings.proxyToken };
      localStorage.setItem('mise-v1', JSON.stringify(data));
      window.location.reload();
    } catch (e) { setStatus((e as Error).message); }
  };

  return (
    <div className="screen no-tabs">
      <BackHeader title="Settings" />

      {s.account && (
        <section className="card">
          <div className="between"><h2 className="h2">{s.account.householdName}</h2><span className="xs" style={{ fontWeight: 600, color: s.syncStatus === 'offline' ? 'var(--amber-ink)' : 'var(--green)' }}>{STATUS[s.syncStatus]}</span></div>
          <div className="col" style={{ gap: 6 }}>
            {s.members.map((m) => <div key={m.userId} className="between small"><span>{m.name}{m.userId === s.account!.userId ? ' (you)' : ''}</span></div>)}
          </div>
          <div className="banner green">
            <span className="xs" style={{ fontWeight: 600 }}>Invite code</span>
            <span className="display" style={{ fontSize: 28, letterSpacing: 3 }}>{s.account.inviteCode}</span>
            <span className="xs muted2">The other person opens this same link, creates an account, picks “Join with a code” and types this in.</span>
            <button className="btn sm dark" style={{ alignSelf: 'flex-start' }} onClick={async () => {
              const text = `Join my kitchen on Opus: ${window.location.origin}${window.location.pathname}\nInvite code: ${s.account!.inviteCode}`;
              try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setStatus('Invite copied.'); } } catch { /* cancelled */ }
            }}>Share invite</button>
          </div>
          <div className="xs muted">Signed in as {s.account.email}</div>
          <div className="row">
            <button className="btn grow" onClick={() => syncNow()}>Sync now</button>
            <button className="btn grow danger" onClick={async () => { await signOut(); window.location.reload(); }}>Sign out</button>
          </div>
        </section>
      )}

      {s.account && <HealthCard />}

      {getBackend() ? (
        <section className="card">
          <h2 className="h2">Claude connection</h2>
          <div className="small muted" style={{ lineHeight: 1.5 }}>Camera checks, scans and recipe import go through your kitchen’s server, which holds the API key. Nothing to set up on this phone.</div>
          <label className="field">Model (shared by everyone in the kitchen)
            <input className="input" value={st.model} onChange={(e) => setSt({ ...st, model: e.target.value.trim() })} />
          </label>
          <button className="btn" onClick={test}>Test connection</button>
          {status && <div className="small" style={{ color: status.startsWith('Connected') || status.startsWith('Invite') ? 'var(--green)' : status === 'Testing…' ? 'var(--muted)' : 'var(--red-ink)' }}>{status}</div>}
        </section>
      ) : (
      <section className="card">
        <h2 className="h2">Claude connection</h2>
        <div className="small muted" style={{ lineHeight: 1.5 }}>Powers the camera checks, receipt and grocery scans, recipe import and meal estimates. Create a key at console.anthropic.com. Usage is billed to your Anthropic account.</div>
        <label className="field">API key
          <input className="input" type="password" autoComplete="off" value={st.apiKey} onChange={(e) => setSt({ ...st, apiKey: e.target.value.trim() })} placeholder="sk-ant-…" />
        </label>
        <div className="note">Your key is stored only on this phone, in this app’s storage. It is never put in the code, the repo or a backup file. Anyone who unlocks your phone and opens the browser’s developer tools could see it, so use a key with a spending limit.</div>
        <label className="field">Model
          <input className="input" value={st.model} onChange={(e) => setSt({ ...st, model: e.target.value.trim() })} />
        </label>
        <label className="field">Proxy URL (optional, instead of a key)
          <input className="input" value={st.proxyUrl} onChange={(e) => setSt({ ...st, proxyUrl: e.target.value.trim() })} placeholder="https://your-worker.workers.dev" />
        </label>
        {st.proxyUrl && (
          <label className="field">Proxy token
            <input className="input" type="password" autoComplete="off" value={st.proxyToken} onChange={(e) => setSt({ ...st, proxyToken: e.target.value.trim() })} placeholder="The APP_TOKEN you set on the proxy" />
          </label>
        )}
        <div className="row">
          <button className="btn grow" onClick={test}>Test connection</button>
        </div>
        {status && <div className="small" style={{ color: status.startsWith('Connected') ? 'var(--green)' : status === 'Testing…' ? 'var(--muted)' : 'var(--red-ink)' }}>{status}</div>}
      </section>
      )}

      <section className="card">
        <h2 className="h2">Shopping</h2>
        <label className="field">Stores you shop at (comma separated)
          <input className="input" value={st.stores.join(', ')} onChange={(e) => setSt({ ...st, stores: e.target.value.split(',') })} />
        </label>
        <label className="field">Main store
          <select className="input" value={st.homeStore} onChange={(e) => setSt({ ...st, homeStore: e.target.value })}>
            {st.stores.map((x) => x.trim()).filter(Boolean).map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <label className="field">Weekly grocery budget ($)
          <input className="input" inputMode="decimal" value={st.weeklyBudget} onChange={(e) => setSt({ ...st, weeklyBudget: +e.target.value || 0 })} />
        </label>
      </section>

      <button className="btn primary" onClick={save}>{saved ? 'Saved' : 'Save settings'}</button>

      <section className="card">
        <h2 className="h2">Your data</h2>
        <div className="small muted">{s.account ? 'Your kitchen is saved on your server and on this phone. A backup file is still handy before big changes.' : 'Everything lives on this phone. Back it up now and then, especially before clearing your browser data.'}</div>
        <div className="grid2">
          <button className="btn" onClick={exportData}>Export backup</button>
          {!s.account && <button className="btn" onClick={() => fileRef.current?.click()}>Restore backup</button>}
        </div>
        <input ref={fileRef} type="file" accept="application/json" className="sr-only" aria-label="Choose a backup file" onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
        {!s.account && <button className="btn danger" onClick={() => { if (confirm('Erase everything in Opus on this phone? This can’t be undone unless you exported a backup.')) { localStorage.removeItem('mise-v1'); window.location.reload(); } }}>Erase all data</button>}
      </section>

      <section className="card">
        <h2 className="h2">Put Opus on your home screen</h2>
        <div className="small muted" style={{ lineHeight: 1.5 }}>On iPhone: open this page in Safari, tap the Share button, then “Add to Home Screen”. It opens full-screen like a normal app and works offline (the camera features need internet).</div>
      </section>
    </div>
  );
}
