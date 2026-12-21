import { useState } from 'react';
import { getBackend } from '../lib/backend';
import { prepareToJoin, signOut } from '../lib/account';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="screen" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 48px)', minHeight: '100dvh' }}>
      <div className="row" style={{ gap: 12 }}>
        <img src="./icon.svg" alt="" width={52} height={52} style={{ borderRadius: 14 }} />
        <div>
          <h1 className="h1">Opus</h1>
          <div className="small muted">Your shared kitchen</div>
        </div>
      </div>
      {children}
    </div>
  );
}

export function SignIn({ onDone }: { onDone: () => void }) {
  const b = getBackend()!;
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (mode === 'up') {
        const r = await b.signUp(email.trim(), password);
        if (r.needsConfirm) { setMsg({ text: 'Check your email and tap the confirmation link, then come back here and sign in.', ok: true }); setMode('in'); setBusy(false); return; }
      } else await b.signIn(email.trim(), password);
      onDone();
    } catch (x) { setMsg({ text: (x as Error).message }); }
    setBusy(false);
  };

  return (
    <Shell>
      <div className="card">
        <div className="seg">
          <button className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setMsg(null); }}>Sign in</button>
          <button className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setMsg(null); }}>Create account</button>
        </div>
        <form className="col" onSubmit={submit}>
          <label className="field">Email<input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field">Password
            <input className="input" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {mode === 'up' && <div className="xs muted">At least 8 characters.</div>}
          {msg && <div className={`small ${msg.ok ? 'tone-green' : 'tone-red'}`}>{msg.text}</div>}
          <button className="btn primary" disabled={busy}>{busy ? <span className="spinner" /> : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        </form>
        {mode === 'in' && (
          <button className="btn ghost small" onClick={async () => {
            if (!email.trim()) { setMsg({ text: 'Type your email first, then tap this again.' }); return; }
            try { await b.resetPassword(email.trim()); setMsg({ text: 'If that email has an account, a reset link is on its way.', ok: true }); } catch (x) { setMsg({ text: (x as Error).message }); }
          }}>Forgot password?</button>
        )}
      </div>
      <div className="xs muted" style={{ lineHeight: 1.5 }}>Each person signs in on their own phone. Your fridge, grocery list and cookbook are shared; your meals, weight and goals are yours, and the other person can see them but not change them.</div>
    </Shell>
  );
}

export function HouseholdSetup({ onDone }: { onDone: () => void }) {
  const b = getBackend()!;
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [house, setHouse] = useState('Our kitchen');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      if (mode === 'create') await b.createHousehold(house.trim() || 'Our kitchen', name.trim());
      else { prepareToJoin(); await b.joinHousehold(code, name.trim()); }
      onDone();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };

  return (
    <Shell>
      <div className="card">
        <h2 className="h2" style={{ fontSize: 20 }}>Set up your kitchen</h2>
        <div className="seg">
          <button className={mode === 'create' ? 'on' : ''} onClick={() => setMode('create')}>Start a new one</button>
          <button className={mode === 'join' ? 'on' : ''} onClick={() => setMode('join')}>Join with a code</button>
        </div>
        <form className="col" onSubmit={submit}>
          <label className="field">Your first name<input className="input" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown to the other person" /></label>
          {mode === 'create' ? (
            <label className="field">Kitchen name<input className="input" maxLength={60} value={house} onChange={(e) => setHouse(e.target.value)} /></label>
          ) : (
            <label className="field">Invite code
              <input className="input" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="8 letters and numbers" autoCapitalize="characters" style={{ letterSpacing: 2, fontWeight: 600 }} />
            </label>
          )}
          <div className="xs muted">{mode === 'create' ? 'Anything already on this phone (fridge, recipes, your logs) moves into the new kitchen. You’ll get a code to invite the other person.' : 'The person who set up the kitchen finds the code in Settings. Your own logs on this phone are kept; the kitchen comes from theirs.'}</div>
          {err && <div className="small tone-red">{err}</div>}
          <button className="btn primary" disabled={busy}>{busy ? <span className="spinner" /> : mode === 'create' ? 'Create kitchen' : 'Join kitchen'}</button>
        </form>
      </div>
      <button className="btn ghost small" onClick={async () => { await signOut(); onDone(); }}>Sign out</button>
    </Shell>
  );
}
