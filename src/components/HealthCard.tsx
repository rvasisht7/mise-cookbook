import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getBackend } from '../lib/backend';
import { useStore } from '../lib/store';

export const SHORTCUT_NAME = 'Opus Health';
export const runShortcutUrl = () => `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`;

function CopyRow({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* the text stays selectable */ }
  };
  return (
    <div className="col" style={{ gap: 4 }}>
      <span className="xs muted" style={{ fontWeight: 600 }}>{label}</span>
      <div className="row" style={{ gap: 8 }}>
        <code className="grow xs" style={{ background: '#F2F4F2', borderRadius: 10, padding: '10px 12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', userSelect: 'all' }}>{secret ? value.slice(0, 12) + '…' : value}</code>
        <button className="btn sm" onClick={copy} aria-label={`Copy ${label}`}>{done ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  );
}

/** Settings card: connect Apple Health through an iPhone Shortcut. */
export function HealthCard() {
  const s = useStore();
  const be = getBackend();
  const loc = useLocation();
  const ref = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [guide, setGuide] = useState(false);
  const token = s.settings.healthToken;

  useEffect(() => { if (loc.hash === '#health') ref.current?.scrollIntoView({ block: 'start' }); }, [loc.hash]);

  const last = useMemo(() => Object.values(s.health ?? {}).reduce((a, h) => Math.max(a, h.at ?? 0), 0), [s.health]);
  const lastText = last ? new Date(last).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';

  const call = async (action: 'token' | 'revoke') => {
    if (!be) return;
    setBusy(true); setErr('');
    try {
      if (action === 'token') {
        const r = await be.invoke<{ token: string }>('health', { action });
        s.set({ settings: { ...s.settings, healthToken: r.token } });
        setGuide(true);
      } else {
        await be.invoke('health', { action });
        s.set({ settings: { ...s.settings, healthToken: undefined } });
      }
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  return (
    <section className="card" id="health" ref={ref}>
      <div className="between"><h2 className="h2">Apple Health</h2>{token && <span className="xs" style={{ fontWeight: 600, color: last ? 'var(--green)' : 'var(--amber-ink)' }}>{last ? `Updated ${lastText}` : 'Waiting for first update'}</span>}</div>
      {!be ? (
        <div className="small muted" style={{ lineHeight: 1.5 }}>Apple Health sync needs your kitchen’s server (the two-phone setup). It isn’t available in one-phone mode.</div>
      ) : !token ? (
        <>
          <div className="small muted" style={{ lineHeight: 1.5 }}>Bring in your steps and Apple Watch calories automatically. A Shortcut on your iPhone reads them from Health and sends them to Opus with a private key that only works for you. Your partner sees the totals in your Track, same as now.</div>
          <button className="btn primary block" disabled={busy} onClick={() => call('token')}>{busy ? 'Setting up…' : 'Connect Apple Health'}</button>
        </>
      ) : (
        <>
          <CopyRow label="Web address (URL)" value={be.functionUrl('health')} />
          <CopyRow label="Your private key (x-opus-token)" value={token} secret />
          <div className="xs muted" style={{ lineHeight: 1.5 }}>Treat the key like a password: it can only add your health numbers to Opus, but don’t share it.</div>
          <button className="btn block" onClick={() => setGuide(!guide)}>{guide ? 'Hide' : 'Show'} Shortcut setup steps</button>
          {guide && (
            <ol className="small" style={{ lineHeight: 1.55, paddingLeft: 20, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Open <b>Shortcuts</b> → <b>+</b>. Name it <b>{SHORTCUT_NAME}</b>.</li>
              <li>Add <b>Find Health Samples</b>: Type <b>Steps</b>, Start Date <b>is today</b>, Group By <b>Day</b>.</li>
              <li>Add <b>Find Health Samples</b> again: Type <b>Active Energy</b>, Start Date <b>is today</b>, Group By <b>Day</b>.</li>
              <li>Add <b>Get Contents of URL</b>. Paste the web address. Method <b>POST</b>. Header <b>x-opus-token</b> = your key. Request Body <b>JSON</b> with: <b>date</b> (Text) = Current Date, formatted <b>yyyy-MM-dd</b>; <b>steps</b> (Number) = the Steps samples (tap the variable → <b>Value</b>); <b>activeKcal</b> (Number) = the Active Energy samples (→ <b>Value</b>).</li>
              <li>Tap ▶︎ once and allow Health access. Opus should update within a few seconds.</li>
              <li>Make it automatic: <b>Automation</b> → <b>+</b> → <b>Time of Day</b> → <b>Run Immediately</b> → {SHORTCUT_NAME}. Add a few times (e.g. noon, 6 pm, 9 pm).</li>
            </ol>
          )}
          <a className="btn primary block" href={runShortcutUrl()}>Update from Apple Health now</a>
          <div className="row">
            <button className="btn grow" disabled={busy} onClick={() => { if (confirm('Make a new key? The old one stops working, so you’ll paste the new one into your Shortcut.')) call('token'); }}>New key</button>
            <button className="btn grow danger" disabled={busy} onClick={() => { if (confirm('Turn off Apple Health sync? Numbers already in Opus stay.')) call('revoke'); }}>Turn off</button>
          </div>
        </>
      )}
      {err && <div className="banner red small">{err}</div>}
    </section>
  );
}
