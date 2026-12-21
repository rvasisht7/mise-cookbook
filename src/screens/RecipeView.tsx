import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AiSetupNote, BackHeader, Icon, MacroGrid, PhotoButton, Sheet, StarInput, Stars, useToast } from '../components/ui';
import { INGREDIENTS } from '../data/ingredients';
import { TECHNIQUES } from '../data/techniques';
import { aiReady, checkStep, type StepCheck } from '../lib/claude';
import { fridgeMatch, inventoryAmount, money, recipeAllergens, recipeCostPerServing, recipeMacros } from '../lib/core';
import { findRecipe, ratingSummary, useStore } from '../lib/store';
import { ALLERGENS, type Recipe } from '../types';

export default function RecipeView() {
  const { id } = useParams();
  const recipe = findRecipe(id);
  if (!recipe) return <div className="screen"><BackHeader title="Recipe not found" /></div>;
  return <RecipeInner recipe={recipe} />;
}

function RecipeInner({ recipe }: { recipe: Recipe }) {
  const s = useStore();
  const nav = useNavigate();
  const [cooking, setCooking] = useState(false);
  const [toast, setToast] = useToast();
  const macros = useMemo(() => recipeMacros(recipe), [recipe]);
  const cost = recipeCostPerServing(recipe, s.prices);
  const match = fridgeMatch(recipe, s.inventory);
  const allergens = recipeAllergens(recipe);
  const saved = s.saved.includes(recipe.id);
  const cooked = s.cooked[recipe.id];

  if (cooking) return <CookMode recipe={recipe} onExit={() => setCooking(false)} onDone={() => nav(`/cooked/${recipe.id}`)} />;

  return (
    <div className="screen no-tabs">
      <BackHeader title={recipe.name} sub={`${recipe.cuisine} · ${recipe.course} · ${recipe.servings} servings`}
        right={<button className="icon-btn" aria-label={saved ? 'Remove from cookbook' : 'Save to cookbook'} onClick={() => s.toggleSaved(recipe.id)}>
          <Icon name="heart" size={20} fill={saved ? 'var(--green)' : 'none'} color={saved ? 'var(--green)' : undefined} />
        </button>} />

      <div className="card">
        {recipe.blurb && <div className="small muted">{recipe.blurb}</div>}
        <div className="row small wrap" style={{ gap: 14, fontWeight: 500 }}>
          <span>{recipe.timeMin} min</span>
          <span>{money(cost)} / serving</span>
          <span>{'●'.repeat(recipe.difficulty)}{'○'.repeat(3 - recipe.difficulty)} difficulty</span>
          <span>{recipe.equipment.join(', ') || 'No cooking'}</span>
        </div>
        <div className="xs muted" style={{ marginBottom: -6 }}>Per serving</div>
        <MacroGrid m={macros} />
        {allergens.length > 0 && (
          <div className="xs" style={{ color: 'var(--amber-ink)', fontWeight: 600 }}>Contains: {allergens.map((a) => ALLERGENS.find((x) => x.code === a)?.label).join(', ')}</div>
        )}
        {cooked && <div className="xs muted">Cooked {cooked.count}× in this kitchen · last {new Date(cooked.last).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>}
        {recipe.source !== 'starter' && <div className="xs muted" style={{ wordBreak: 'break-word' }}>{recipe.source === 'ai' ? 'Written by Claude from a post' : 'Imported recipe'}{recipe.sourceNote ? ` · ${recipe.sourceNote}` : ''} · nutrition for unmatched ingredients is an AI estimate</div>}
      </div>

      <RatingCard recipe={recipe} />

      <div className="card">
        <div className="between">
          <h2 className="h2">Ingredients</h2>
          <span className="xs muted">{match.have} of {match.need} on hand</span>
        </div>
        <div className="col" style={{ gap: 0 }}>
          {recipe.ingredients.map((l, idx) => {
            const info = INGREDIENTS[l.k];
            const have = info?.staple ? true : info ? inventoryAmount(s.inventory, l.k) >= l.amt * 0.6 : false;
            return (
              <div key={idx} className="list-row" style={{ padding: '9px 0' }}>
                <span style={{ width: 10, height: 10, borderRadius: 5, flexShrink: 0, background: have ? 'var(--green)' : 'var(--line)' }} aria-label={have ? 'You have this' : 'Not in your kitchen'} />
                <span className="grow small">{l.text}{l.optional ? <span className="muted"> (optional)</span> : null}</span>
              </div>
            );
          })}
        </div>
        {match.missing.length > 0 && (
          <button className="btn" onClick={() => { const n = s.planRecipe(recipe); setToast(n ? `Added ${n} item${n === 1 ? '' : 's'} to your grocery list` : 'You already have everything'); }}>
            <Icon name="cart" size={18} /> Add {match.missing.length} missing to grocery list
          </button>
        )}
      </div>

      <div className="card">
        <h2 className="h2">Steps</h2>
        <ol className="col" style={{ margin: 0, paddingLeft: 20, gap: 10 }}>
          {recipe.steps.map((st, i) => <li key={i} className="small" style={{ lineHeight: 1.5 }}><b>{st.title}.</b> {st.text}</li>)}
        </ol>
      </div>

      <div className="bottom-bar">
        <button className="btn primary" onClick={() => setCooking(true)}>Start cooking</button>
      </div>
      {toast}
    </div>
  );
}

function RatingCard({ recipe }: { recipe: Recipe }) {
  const s = useStore();
  const sum = ratingSummary(s, recipe.id);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(s.ratings[recipe.id]?.note ?? '');
  return (
    <div className="card">
      <div className="between">
        <h2 className="h2">Your rating</h2>
        {sum.count > 1 && <span className="row small" style={{ gap: 6 }}><Stars value={sum.avg!} size={14} /><b>{sum.avg!.toFixed(1)}</b><span className="muted">avg</span></span>}
      </div>
      <StarInput value={sum.mine} onChange={(n) => s.rate(recipe.id, n)} size={26} />
      {sum.others.map((o) => (
        <div key={o.id} className="row small" style={{ gap: 8 }}>
          <span className="muted2" style={{ minWidth: 70 }}>{o.name}</span><Stars value={o.rating!} size={15} />
          {s.partners[o.id]?.ratings[recipe.id]?.note && <span className="xs muted">“{s.partners[o.id].ratings[recipe.id].note}”</span>}
        </div>
      ))}
      {noteOpen || s.ratings[recipe.id]?.note ? (
        <form className="row" onSubmit={(e) => { e.preventDefault(); s.rate(recipe.id, undefined, note.trim()); setNoteOpen(false); }}>
          <input className="input grow" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for next time" aria-label="Your note" />
          <button className="btn">Save</button>
        </form>
      ) : <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setNoteOpen(true)}>+ Add a note</button>}
    </div>
  );
}

// ---------------- cook mode ----------------
function CookMode({ recipe, onExit, onDone }: { recipe: Recipe; onExit: () => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [technique, setTechnique] = useState<string | null>(null);
  const [check, setCheck] = useState<{ url: string; result?: StepCheck; error?: string; loading: boolean } | null>(null);
  const step = recipe.steps[i];
  const last = i === recipe.steps.length - 1;
  const remaining = recipe.steps.slice(i).reduce((a, s) => a + (s.timerMin ?? 2), 0);

  useEffect(() => { setCheck(null); window.scrollTo(0, 0); }, [i]);
  useWakeLock();

  const runCheck = async (b64: string, url: string) => {
    setCheck({ url, loading: true });
    try { setCheck({ url, loading: false, result: await checkStep(b64, recipe, step) }); }
    catch (e) { setCheck({ url, loading: false, error: (e as Error).message }); }
  };

  return (
    <div className="screen no-tabs">
      <div className="row">
        <button className="icon-btn" aria-label="Leave cook mode" onClick={onExit}><Icon name="x" size={20} /></button>
        <div className="grow">
          <div className="xs muted">{recipe.cuisine} · {recipe.course}</div>
          <h1 className="h1" style={{ fontSize: 22 }}>{recipe.name}</h1>
        </div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <div className="between xs muted" style={{ fontWeight: 600 }}><span>Step {i + 1} of {recipe.steps.length}</span><span>About {Math.round(remaining)} min left</span></div>
        <div className="steps-bar">{recipe.steps.map((_, n) => <div key={n} className={n <= i ? 'done' : ''} />)}</div>
      </div>

      <div className="card">
        <h2 className="display" style={{ margin: 0, fontSize: 24 }}>{step.title}</h2>
        <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5 }}>{step.text}</p>
        {step.timerMin ? <Timer key={i} minutes={step.timerMin} /> : null}
        {step.safety && <div className="banner amber small"><b>Safety</b>{step.safety} Use a thermometer; the camera can’t see inside.</div>}
      </div>

      {step.technique && TECHNIQUES[step.technique] && (
        <button className="banner blue" style={{ border: 'none', textAlign: 'left', flexDirection: 'row', alignItems: 'center', gap: 12 }} onClick={() => setTechnique(step.technique!)}>
          <span className="thumb" style={{ width: 40, height: 40, background: 'var(--blue)' }}><Icon name="cap" color="#fff" size={20} /></span>
          <span className="grow"><b className="small">Technique: {TECHNIQUES[step.technique].name}</b><br /><span className="xs muted2">{TECHNIQUES[step.technique].summary}</span></span>
        </button>
      )}

      {step.check && (
        <div className="card">
          <div className="row">
            {check?.url && <img src={check.url} alt="Your photo" style={{ width: 84, height: 84, borderRadius: 14, objectFit: 'cover' }} />}
            <div className="grow col" style={{ gap: 4 }}>
              {!check && <><div className="xs" style={{ fontWeight: 600, color: 'var(--green)' }}>Camera check</div><div className="small">What it should look like: {step.check}</div></>}
              {check?.loading && <div className="row small"><span className="spinner dark" /> Looking at your photo…</div>}
              {check?.result && <>
                <div className="xs" style={{ fontWeight: 600, color: check.result.verdict === 'good' ? 'var(--green)' : check.result.verdict === 'adjust' ? 'var(--amber-ink)' : 'var(--muted)' }}>
                  Camera check · {check.result.verdict === 'good' ? 'looks good' : check.result.verdict === 'adjust' ? 'needs a tweak' : 'hard to tell'}
                </div>
                <div className="small" style={{ lineHeight: 1.4 }}>{check.result.message}</div>
              </>}
              {check?.error && <div className="small tone-red">{check.error}</div>}
            </div>
          </div>
          {aiReady() ? (
            <PhotoButton className="btn block" onPhoto={runCheck} label={<><Icon name="camera" size={18} /> {check ? 'Check again' : 'Check my work'}</>} />
          ) : <AiSetupNote />}
        </div>
      )}

      <div className="bottom-bar">
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {last ? <button className="btn primary" onClick={onDone}>Done cooking</button> : <button className="btn primary" onClick={() => setI(i + 1)}>Next step</button>}
      </div>

      <Sheet open={!!technique} onClose={() => setTechnique(null)} title={technique ? TECHNIQUES[technique].name : ''}>
        {technique && (() => {
          const t = TECHNIQUES[technique];
          return <>
            <div className="small" style={{ lineHeight: 1.5 }}>{t.summary}</div>
            <div className="card"><h3 className="h2">How to</h3><ol style={{ margin: 0, paddingLeft: 20 }} className="col small">{t.steps.map((x, n) => <li key={n} style={{ lineHeight: 1.5 }}>{x}</li>)}</ol></div>
            <div className="banner amber small"><b>Common mistakes</b>{t.mistakes.map((m, n) => <span key={n}>• {m}</span>)}</div>
          </>;
        })()}
      </Sheet>
    </div>
  );
}

function Timer({ minutes }: { minutes: number }) {
  const total = Math.round(minutes * 60);
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);
  useEffect(() => {
    if (!running) return;
    endAt.current = Date.now() + left * 1000;
    const t = setInterval(() => {
      const l = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) { setRunning(false); alarm(); }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <div className="row">
      <button className={`btn sm ${running ? '' : 'dark'}`} onClick={() => setRunning(!running)}>
        <Icon name="timer" size={16} /> {left === 0 ? 'Done!' : running ? `Pause ${mm}:${ss}` : left === total ? `Timer ${fmtMin(minutes)}` : `Resume ${mm}:${ss}`}
      </button>
      {left !== total && <button className="btn sm ghost" onClick={() => { setRunning(false); setLeft(total); }}>Reset</button>}
    </div>
  );
}
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : m < 1 ? `${Math.round(m * 60)} sec` : `${m} min`);

function alarm() {
  try {
    navigator.vibrate?.([300, 150, 300]);
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch { /* sound is optional */ }
}

/** Keeps the screen on while cooking, where the browser supports it. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);
}

