import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, Icon, Sheet } from '../components/ui';
import { aiReady, estimateMeal } from '../lib/claude';
import { addMacros, norm, recipeMacros, roundMacros, scaleMacros, todayStr, uid, ZERO } from '../lib/core';
import { allRecipes, useStore } from '../lib/store';
import type { Macros } from '../types';

const shift = (date: string, days: number) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + days); return todayStr(d); };
const label = (date: string) => {
  const t = todayStr();
  if (date === t) return 'Today';
  if (date === shift(t, -1)) return 'Yesterday';
  return new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
};

export default function Tracker() {
  const s = useStore();
  const nav = useNavigate();
  const [date, setDate] = useState(todayStr());
  const [sheet, setSheet] = useState<'meal' | 'weight' | 'steps' | 'activity' | 'goals' | null>(null);
  const [viewing, setViewing] = useState<string>('me');
  const partner = viewing === 'me' ? null : s.partners[viewing];
  const ro = !!partner; // the other person's data is view-only
  const src = partner
    ? { meals: partner.meals, goals: partner.goals ?? s.goals, activities: partner.activities, steps: partner.steps, weights: partner.weights }
    : { meals: s.meals, goals: s.goals, activities: s.activities, steps: s.steps, weights: s.weights };
  const partnerIds = Object.keys(s.partners);

  const meals = src.meals.filter((m) => m.date === date);
  const eaten = roundMacros(meals.reduce((a, m) => addMacros(a, m.macros), ZERO));
  const g = src.goals;
  const acts = src.activities.filter((a) => a.date === date);
  const steps = src.steps[date] ?? 0;
  const burned = Math.round(acts.reduce((a, x) => a + (x.kcal ?? 0), 0) + steps * 0.04);
  const weights = [...src.weights].sort((a, b) => a.date.localeCompare(b.date));
  const latest = weights[weights.length - 1];
  const monthAgo = weights.find((w) => w.date >= shift(todayStr(), -30));
  const proteinGap = g.p - eaten.p;

  return (
    <div className="screen">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn" style={{ width: 32, height: 32, border: 'none', background: 'none' }} aria-label="Previous day" onClick={() => setDate(shift(date, -1))}><Icon name="back" size={18} /></button>
            <span className="small muted" style={{ fontWeight: 500 }}>{new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
            {date < todayStr() && <button className="icon-btn" style={{ width: 32, height: 32, border: 'none', background: 'none' }} aria-label="Next day" onClick={() => setDate(shift(date, 1))}><Icon name="next" size={18} /></button>}
          </div>
          <h1 className="h1">{label(date)}</h1>
        </div>
        {!ro && <button className="btn sm" onClick={() => setSheet('goals')}>Edit goals</button>}
      </div>

      {partnerIds.length > 0 && (
        <div className="seg">
          <button className={viewing === 'me' ? 'on' : ''} onClick={() => setViewing('me')}>You</button>
          {partnerIds.map((id) => <button key={id} className={viewing === id ? 'on' : ''} onClick={() => setViewing(id)}>{s.partners[id].name}</button>)}
        </div>
      )}
      {ro && <div className="xs muted" style={{ marginTop: -6 }}>Viewing {partner!.name}’s day against their goals. Only they can change it.</div>}

      <div className="card">
        <div className="between" style={{ alignItems: 'baseline' }}>
          <div><span className="display" style={{ fontSize: 34 }}>{eaten.kcal.toLocaleString()}</span><span className="small muted"> / {g.kcal.toLocaleString()} kcal</span></div>
          <span className="small" style={{ fontWeight: 600, color: eaten.kcal > g.kcal ? 'var(--red-ink)' : 'var(--green)' }}>{eaten.kcal > g.kcal ? `${eaten.kcal - g.kcal} over` : `${g.kcal - eaten.kcal} left`}</span>
        </div>
        <div className="bar" style={{ height: 10 }}><div style={{ width: `${Math.min(100, (eaten.kcal / g.kcal) * 100)}%`, background: 'var(--ink)' }} /></div>
        {([['Protein', eaten.p, g.p, 'var(--blue)'], ['Carbs', eaten.c, g.c, 'var(--amber)'], ['Fat', eaten.f, g.f, 'var(--purple)']] as const).map(([n, v, goal, color]) => (
          <div key={n}>
            <div className="between small" style={{ marginBottom: 5 }}><b>{n}</b><span className="muted2">{v} / {goal} g</span></div>
            <Bar pct={(v / goal) * 100} color={color} />
          </div>
        ))}
      </div>

      {!ro && date === todayStr() && proteinGap > 15 && (
        <button className="banner dark" style={{ border: 'none', textAlign: 'left', flexDirection: 'row', alignItems: 'center' }} onClick={() => { s.set({ mode: 'protein', course: 'All' }); nav('/'); }}>
          <span className="grow"><span className="xs" style={{ color: '#9FD8B8', fontWeight: 600 }}>Close the gap</span><br /><span className="small">You’re {proteinGap} g short on protein. See dishes that fit what’s left of your day.</span></span>
          <Icon name="next" color="#fff" />
        </button>
      )}

      <div className="card">
        <div className="between"><h2 className="h2">Weight</h2>{!ro && <button className="btn sm" onClick={() => setSheet('weight')}>+ Log weight</button>}</div>
        {latest ? (
          <>
            <div className="row" style={{ alignItems: 'baseline' }}>
              <span className="display" style={{ fontSize: 30 }}>{latest.lb} lb</span>
              {monthAgo && monthAgo !== latest && <span className="small" style={{ fontWeight: 600, color: 'var(--green)' }}>{(latest.lb - monthAgo.lb > 0 ? '+' : '') + (latest.lb - monthAgo.lb).toFixed(1)} lb in 30 days</span>}
            </div>
            <Sparkline points={weights.slice(-30).map((w) => w.lb)} goal={g.weightLb} />
            <div className="between xs muted"><span>{weights.slice(-30)[0]?.date.slice(5)}</span>{g.weightLb ? <span style={{ color: 'var(--green)', fontWeight: 600 }}>Goal {g.weightLb} lb</span> : <span />}<span>Latest</span></div>
          </>
        ) : <div className="small muted">Log your weight to see a trend line. Weigh at the same time of day for the cleanest trend.</div>}
      </div>

      <div className="grid2">
        <button className="card" style={{ border: 'none', textAlign: 'left', gap: 8 }} disabled={ro} onClick={() => setSheet('steps')}>
          <span className="small muted" style={{ fontWeight: 600 }}>Steps</span>
          <span className="display" style={{ fontSize: 26 }}>{steps.toLocaleString()}</span>
          <Bar pct={(steps / g.steps) * 100} />
          <span className="xs muted">Goal {g.steps.toLocaleString()}{ro ? '' : ' · tap to update'}</span>
        </button>
        <div className="card" style={{ gap: 8 }}>
          <span className="small muted" style={{ fontWeight: 600 }}>Burned</span>
          <span className="display" style={{ fontSize: 26 }}>{burned} kcal</span>
          <span className="xs muted" style={{ lineHeight: 1.4 }}>Rough estimate from activities and steps</span>
        </div>
      </div>

      <div className="card">
        <div className="between"><h2 className="h2">Activities</h2>{!ro && <button className="btn sm" onClick={() => setSheet('activity')}>+ Add activity</button>}</div>
        {acts.length === 0 && <div className="small muted">Nothing logged.</div>}
        {acts.map((a) => (
          <div key={a.id} className="between small">
            <span><b>{a.name}</b>{a.kcal ? <span className="muted"> · {a.kcal} kcal</span> : null}</span>
            <span className="row muted2">{a.minutes} min{!ro && <button className="icon-btn" style={{ width: 28, height: 28, border: 'none' }} aria-label={`Delete ${a.name}`} onClick={() => s.set({ activities: s.activities.filter((x) => x.id !== a.id) })}><Icon name="x" size={14} /></button>}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="between"><h2 className="h2">Meals</h2>{!ro && <button className="btn sm primary" onClick={() => setSheet('meal')}>+ Log meal</button>}</div>
        {meals.length === 0 && <div className="small muted">{ro ? 'Nothing logged yet.' : 'Nothing logged. Finishing a recipe in cook mode logs it for you.'}</div>}
        {meals.map((m) => (
          <div key={m.id} className="between small">
            <span className="grow">{m.name}{m.servings !== 1 ? ` ×${m.servings}` : ''}{m.estimated ? <span className="muted"> (estimate)</span> : null}<br /><span className="xs muted">{Math.round(m.macros.p)}p · {Math.round(m.macros.c)}c · {Math.round(m.macros.f)}f</span></span>
            <span className="row">{Math.round(m.macros.kcal)}{!ro && <button className="icon-btn" style={{ width: 28, height: 28, border: 'none' }} aria-label={`Delete ${m.name}`} onClick={() => s.removeMeal(m.id)}><Icon name="x" size={14} /></button>}</span>
          </div>
        ))}
      </div>

      <MealSheet open={sheet === 'meal'} date={date} onClose={() => setSheet(null)} />
      <NumberSheet open={sheet === 'weight'} title="Log weight" unit="lb" initial={latest?.lb} onClose={() => setSheet(null)}
        onSave={(v) => s.set({ weights: [...s.weights.filter((w) => w.date !== date), { date, lb: v }] })} />
      <NumberSheet open={sheet === 'steps'} title="Steps" unit="steps" initial={steps || undefined} onClose={() => setSheet(null)}
        hint="Copy today’s number from the Health app or your watch."
        onSave={(v) => s.set({ steps: { ...s.steps, [date]: Math.round(v) } })} />
      <ActivitySheet open={sheet === 'activity'} date={date} onClose={() => setSheet(null)} />
      <GoalsSheet open={sheet === 'goals'} onClose={() => setSheet(null)} />
    </div>
  );
}

function Sparkline({ points, goal }: { points: number[]; goal?: number }) {
  if (points.length < 2) return <div className="xs muted">Log a few more days to see a trend.</div>;
  const all = goal ? [...points, goal] : points;
  const min = Math.min(...all) - 0.5, max = Math.max(...all) + 0.5;
  const W = 320, H = 80;
  const y = (v: number) => H - ((v - min) / (max - min)) * (H - 8) - 4;
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * (W - 8) + 4},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Weight trend from ${points[0]} to ${points[points.length - 1]} lb`}>
      {goal && <line x1="0" x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--green)" strokeDasharray="4 4" />}
      <polyline points={pts} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function NumberSheet({ open, title, unit, initial, hint, onClose, onSave }: { open: boolean; title: string; unit: string; initial?: number; hint?: string; onClose: () => void; onSave: (v: number) => void }) {
  const [v, setV] = useState('');
  return (
    <Sheet open={open} onClose={() => { setV(''); onClose(); }} title={title}>
      {hint && <div className="small muted">{hint}</div>}
      <label className="field">{unit}<input className="input" inputMode="decimal" autoFocus placeholder={initial ? String(initial) : ''} value={v} onChange={(e) => setV(e.target.value)} /></label>
      <button className="btn primary block" disabled={!(parseFloat(v) > 0)} onClick={() => { onSave(parseFloat(v)); setV(''); onClose(); }}>Save</button>
    </Sheet>
  );
}

function ActivitySheet({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState('');
  const [min, setMin] = useState('');
  const [kcal, setKcal] = useState('');
  const presets = ['Free weights', 'Walk', 'Run', 'Cycling', 'Basketball', 'Yoga'];
  return (
    <Sheet open={open} onClose={onClose} title="Add activity">
      <div className="row wrap" style={{ gap: 6 }}>{presets.map((p) => <button key={p} className={`chip ${name === p ? 'on' : ''}`} onClick={() => setName(p)}>{p}</button>)}</div>
      <label className="field">Activity<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Free weights, upper body" /></label>
      <div className="grid2">
        <label className="field">Minutes<input className="input" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} /></label>
        <label className="field">Calories (optional)<input className="input" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder="from your watch" /></label>
      </div>
      <button className="btn primary block" disabled={!name.trim() || !(parseFloat(min) > 0)} onClick={() => {
        s.set({ activities: [...s.activities, { id: uid(), date, name: name.trim(), minutes: Math.round(parseFloat(min)), kcal: kcal ? Math.round(parseFloat(kcal)) : undefined }] });
        setName(''); setMin(''); setKcal(''); onClose();
      }}>Save</button>
    </Sheet>
  );
}

function MealSheet({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const s = useStore();
  const [tab, setTab] = useState<'recipe' | 'describe' | 'manual'>('recipe');
  const [q, setQ] = useState('');
  const [servings, setServings] = useState(1);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState({ name: '', kcal: '', p: '', c: '', f: '' });
  const matches = useMemo(() => allRecipes(s).filter((r) => !q || norm(r.name).includes(norm(q))).slice(0, 8), [s, q]);

  const log = (name: string, macros: Macros, extra: { recipeId?: string; servings?: number; estimated?: boolean } = {}) => {
    s.logMeal({ date, name, macros, servings: extra.servings ?? 1, recipeId: extra.recipeId, estimated: extra.estimated });
    setQ(''); setDesc(''); setManual({ name: '', kcal: '', p: '', c: '', f: '' }); onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Log a meal">
      <div className="seg">
        <button className={tab === 'recipe' ? 'on' : ''} onClick={() => setTab('recipe')}>From a recipe</button>
        <button className={tab === 'describe' ? 'on' : ''} onClick={() => setTab('describe')}>Describe it</button>
        <button className={tab === 'manual' ? 'on' : ''} onClick={() => setTab('manual')}>Enter macros</button>
      </div>
      {tab === 'recipe' && <>
        <input className="input" placeholder="Search recipes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search recipes" />
        <div className="between small"><span>Servings eaten</span>
          <div className="row" style={{ gap: 6 }}>{[0.5, 1, 1.5, 2].map((n) => <button key={n} className={`chip ${servings === n ? 'on' : ''}`} onClick={() => setServings(n)}>{n}</button>)}</div>
        </div>
        <div className="card tight">
          {matches.map((r) => {
            const m = recipeMacros(r);
            return (
              <button key={r.id} className="list-row" style={{ border: 'none', borderBottom: '1px solid #EEF1EE', background: 'none', width: '100%', textAlign: 'left' }}
                onClick={() => log(r.name, scaleMacros(m, servings), { recipeId: r.id, servings })}>
                <span className="grow small">{r.name}</span><span className="xs muted">{Math.round(m.kcal * servings)} kcal</span>
              </button>
            );
          })}
        </div>
      </>}
      {tab === 'describe' && <>
        <textarea className="input" style={{ minHeight: 100 }} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Chipotle bowl with chicken, rice, black beans, salsa and cheese" aria-label="Describe what you ate" />
        {!aiReady() && <div className="xs muted">Needs your Claude API key in Settings.</div>}
        {err && <div className="xs tone-red">{err}</div>}
        <button className="btn primary block" disabled={!aiReady() || desc.trim().length < 4 || busy} onClick={async () => {
          setBusy(true); setErr('');
          try { const r = await estimateMeal(desc); log(r.name, r.macros, { estimated: true }); } catch (e) { setErr((e as Error).message); }
          setBusy(false);
        }}>{busy ? <><span className="spinner" /> Estimating…</> : 'Estimate and log'}</button>
        <div className="xs muted">Estimates are marked as estimates in your log.</div>
      </>}
      {tab === 'manual' && <>
        <label className="field">Name<input className="input" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} /></label>
        <div className="grid4">
          {(['kcal', 'p', 'c', 'f'] as const).map((k) => (
            <label key={k} className="field">{k === 'kcal' ? 'kcal' : k === 'p' ? 'Protein g' : k === 'c' ? 'Carbs g' : 'Fat g'}
              <input className="input" inputMode="decimal" value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} /></label>
          ))}
        </div>
        <button className="btn primary block" disabled={!manual.name.trim() || !manual.kcal} onClick={() => log(manual.name.trim(), { kcal: +manual.kcal || 0, p: +manual.p || 0, c: +manual.c || 0, f: +manual.f || 0 })}>Log</button>
      </>}
    </Sheet>
  );
}

function GoalsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [g, setG] = useState(s.goals);
  const field = (k: keyof typeof g, labelText: string) => (
    <label className="field">{labelText}<input className="input" inputMode="decimal" value={g[k] ?? ''} onChange={(e) => setG({ ...g, [k]: e.target.value === '' ? undefined : +e.target.value })} /></label>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Daily goals">
      <div className="grid2">{field('kcal', 'Calories')}{field('p', 'Protein (g)')}{field('c', 'Carbs (g)')}{field('f', 'Fat (g)')}{field('steps', 'Steps')}{field('weightLb', 'Goal weight (lb)')}</div>
      <div className="xs muted">Discover uses what’s left of these each day to suggest dishes. Not sure where to start? A registered dietitian or your doctor can help set targets.</div>
      <button className="btn primary block" onClick={() => { s.set({ goals: { ...g, kcal: g.kcal || 2000, p: g.p || 100, c: g.c || 200, f: g.f || 65, steps: g.steps || 8000 } }); onClose(); }}>Save goals</button>
    </Sheet>
  );
}
