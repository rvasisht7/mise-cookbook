import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { AiSetupNote, BackHeader, Icon, MacroGrid, PhotoButton } from '../components/ui';
import { aiReady, estimateFood, type FoodEstimate } from '../lib/claude';
import { norm, recipeMacros, roundMacros, scaleMacros, todayStr } from '../lib/core';
import { itemsForFood, lookupBarcode, newFoodId, recentMeals, scaleItem, slotFor, sumItems } from '../lib/food';
import { allRecipes, useStore } from '../lib/store';
import { MEAL_SLOTS, type Confidence, type FoodItem, type FoodSource, type MealLog, type MealSlot, type SavedFood } from '../types';

type Mode = 'home' | 'barcode' | 'notfound' | 'photo' | 'restaurant' | 'label' | 'describe' | 'manual';

/** What you're about to log. Either one saved food in servings, or a list of parts you can resize. */
interface Draft {
  title: string;
  source: FoodSource;
  confidence: Confidence;
  basis: string;
  place?: string;
  recipeId?: string;
  food?: SavedFood;
  servings: number;
  grams?: number;
  items: FoodItem[];
  factors: number[];
  save: boolean;
}

const SOURCE_LABEL: Record<FoodSource, string> = {
  recipe: 'Recipe', leftover: 'Leftovers', barcode: 'Barcode', label: 'Label', restaurant: 'Restaurant', photo: 'Photo', describe: 'Described', manual: 'Entered', food: 'My food'
};
export { SOURCE_LABEL };

const CONF: Record<Confidence, { label: string; cls: string }> = {
  high: { label: 'Accurate', cls: 'tone-green' },
  medium: { label: 'Good estimate', cls: 'tone-amber' },
  low: { label: 'Rough estimate', cls: 'tone-red' }
};

function fromFood(f: SavedFood, servings = 1): Draft {
  return { title: f.name, source: f.source === 'barcode' || f.source === 'label' ? f.source : 'food', confidence: f.confidence ?? 'medium', basis: f.basis ?? 'Saved food', food: f, servings, items: itemsForFood(f, 1), factors: [1], save: true };
}
function fromEstimate(e: FoodEstimate, source: FoodSource, place?: string): Draft {
  return { title: e.title, source, confidence: e.confidence, basis: e.basis, place, servings: 1, items: e.items, factors: e.items.map(() => 1), save: source === 'restaurant' };
}

export default function LogFood() {
  const s = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const date = params.get('date') ?? todayStr();
  const [slot, setSlot] = useState<MealSlot>(slotFor());
  const [mode, setMode] = useState<Mode>('home');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [missingCode, setMissingCode] = useState('');
  const ai = aiReady();

  const go = (m: Mode) => { setError(''); setMode(m); };
  const run = async (label: string, fn: () => Promise<Draft | null>) => {
    setBusy(label); setError('');
    try { const d = await fn(); if (d) setDraft(d); } catch (e) { setError((e as Error).message); }
    setBusy('');
  };

  const onBarcode = useCallback((code: string) => {
    run('Looking up the barcode…', async () => {
      const f = await lookupBarcode(code);
      if (f) return fromFood(s.foods.find((x) => x.barcode === f.barcode) ?? f);
      setMissingCode(code); setMode('notfound'); return null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.foods]);

  const log = (d: Draft) => {
    const t = totals(d);
    const base: Omit<MealLog, 'id'> = { date, slot, name: d.title.trim() || 'Meal', servings: d.food ? d.servings : 1, macros: t, source: d.source, confidence: d.confidence, basis: d.basis, place: d.place, recipeId: d.recipeId };
    if (d.food) {
      const saved = d.save ? s.saveFood({ ...d.food, name: d.title.trim() || d.food.name }) : d.food;
      s.logMeal({ ...base, foodId: saved.id, items: [{ name: saved.name, grams: d.grams ?? (saved.servingGrams ? Math.round(saved.servingGrams * d.servings) : undefined), macros: t }] });
    } else {
      const items = d.items.map((it, i) => scaleItem(it, d.factors[i])).filter((_, i) => d.factors[i] > 0);
      s.logMeal({ ...base, items });
      if (d.save) s.saveFood({ id: newFoodId(), name: base.name, servingLabel: '1 meal', macros: t, source: d.source, basis: d.basis, confidence: d.confidence, uses: 0, lastUsed: 0 });
    }
    nav('/track', { state: { toast: `Logged ${base.name} · ${t.kcal} kcal` } });
  };

  if (draft) return <Review draft={draft} setDraft={setDraft} slot={slot} setSlot={setSlot} onBack={() => setDraft(null)} onLog={log} />;

  return (
    <div className="screen no-tabs">
      <BackHeader title="Log food" sub={date === todayStr() ? 'Today' : new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} />
      <div className="seg">{MEAL_SLOTS.map((m) => <button key={m} className={slot === m ? 'on' : ''} onClick={() => setSlot(m)}>{m}</button>)}</div>

      {mode === 'home' && <Home ai={ai} onMode={go} onDraft={setDraft} date={date} slot={slot} />}

      {mode === 'barcode' && (
        <section className="card">
          <h2 className="h2">Scan a barcode</h2>
          <BarcodeScanner onCode={onBarcode} />
          <div className="xs muted">Numbers come from the package label, via the free Open Food Facts database.</div>
        </section>
      )}

      {mode === 'notfound' && (
        <section className="card">
          <h2 className="h2">Not in the food database yet</h2>
          <div className="small muted">Barcode {missingCode} isn’t in Open Food Facts. Snap the nutrition label and Claude reads the numbers exactly. It’s saved, so next time this barcode works.</div>
          {ai ? <PhotoButton className="btn primary block" label={<><Icon name="camera" size={18} /> Photo of the nutrition label</>} onPhoto={(b64) => run('Reading the label…', async () => labelDraft(await estimateFood({ kind: 'label', photo: b64 }), missingCode))} /> : <AiSetupNote />}
          <button className="btn" onClick={() => go('manual')}>Type the numbers instead</button>
        </section>
      )}

      {mode === 'label' && (
        <section className="card">
          <h2 className="h2">Nutrition label</h2>
          <div className="small muted">The most precise way to log anything packaged. Fill the photo with the Nutrition Facts panel.</div>
          {ai ? <PhotoButton className="btn primary block" label={<><Icon name="camera" size={18} /> Photo of the label</>} onPhoto={(b64) => run('Reading the label…', async () => labelDraft(await estimateFood({ kind: 'label', photo: b64 })))} /> : <AiSetupNote />}
        </section>
      )}

      {mode === 'photo' && <PhotoMode ai={ai} busy={!!busy} onEstimate={(b64, note, place) => run('Looking at your plate…', async () => fromEstimate(await estimateFood({ kind: 'photo', photo: b64, note, place }), 'photo', place || undefined))} />}

      {mode === 'restaurant' && <RestaurantMode ai={ai} busy={!!busy} onEstimate={(place, order, photo) => run(`Looking up ${place}…`, async () => fromEstimate(await estimateFood({ kind: 'restaurant', place, order, photo }), 'restaurant', place))} />}

      {mode === 'describe' && <DescribeMode ai={ai} busy={!!busy} onEstimate={(text) => run('Estimating…', async () => fromEstimate(await estimateFood({ kind: 'describe', text }), 'describe'))} />}

      {mode === 'manual' && <ManualMode onDone={(d) => setDraft(d)} />}

      {mode !== 'home' && <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => go('home')}>← Other ways to log</button>}
      {busy && <div className="card row"><span className="spinner dark" /><span className="small">{busy}</span></div>}
      {error && <div className="banner red small">{error}</div>}
    </div>
  );
}

function labelDraft(e: FoodEstimate, barcode?: string): Draft {
  const macros = sumItems(e.items);
  const grams = e.items.reduce((a, i) => a + (i.grams ?? 0), 0) || undefined;
  const food: SavedFood = {
    id: barcode ? 'bc-' + barcode : newFoodId(), name: e.title, barcode, servingLabel: e.servingLabel || (grams ? `${grams} g` : '1 serving'), servingGrams: grams,
    macros, per100g: grams ? roundMacros(scaleMacros(macros, 100 / grams)) : undefined, source: 'label', basis: e.basis, confidence: e.confidence, uses: 0, lastUsed: 0
  };
  return fromFood(food);
}

export function totals(d: Draft): ReturnType<typeof roundMacros> {
  if (d.food) {
    if (d.grams && d.food.per100g) return roundMacros(scaleMacros(d.food.per100g, d.grams / 100));
    return roundMacros(scaleMacros(d.food.macros, d.servings));
  }
  return sumItems(d.items.map((it, i) => scaleItem(it, d.factors[i])));
}

// ---------------------------------------------------------------------------
function Home({ ai, onMode, onDraft, date, slot }: { ai: boolean; onMode: (m: Mode) => void; onDraft: (d: Draft) => void; date: string; slot: MealSlot }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [flash, setFlash] = useState('');
  const recent = useMemo(() => recentMeals(s.meals), [s.meals]);
  const myFoods = useMemo(() => [...s.foods].sort((a, b) => b.uses - a.uses || b.lastUsed - a.lastUsed), [s.foods]);
  const n = norm(q);
  const results = n ? [
    ...myFoods.filter((f) => norm(f.name).includes(n)).slice(0, 6).map((f) => ({ key: f.id, name: f.name, sub: `${f.servingLabel} · ${f.macros.kcal} kcal`, draft: () => fromFood(f) })),
    ...allRecipes(s).filter((r) => norm(r.name).includes(n)).slice(0, 6).map((r) => {
      const m = recipeMacros(r);
      return { key: r.id, name: r.name, sub: `Recipe · 1 serving · ${m.kcal} kcal`, draft: (): Draft => ({ title: r.name, source: 'recipe', confidence: 'high', basis: 'Calculated from the recipe’s ingredients', recipeId: r.id, servings: 1, items: [{ name: r.name, macros: m }], factors: [1], save: false }) };
    })
  ] : [];

  const relog = (m: MealLog) => {
    s.logMeal({ date, slot, name: m.name, servings: m.servings, macros: m.macros, items: m.items, source: m.source, confidence: m.confidence, basis: m.basis, place: m.place, foodId: m.foodId, recipeId: m.recipeId });
    if (m.foodId) { const f = s.foods.find((x) => x.id === m.foodId); if (f) s.saveFood(f); }
    setFlash(`Logged ${m.name} again`);
    setTimeout(() => setFlash(''), 2000);
  };
  const draftFromMeal = (m: MealLog): Draft => {
    const f = m.foodId ? s.foods.find((x) => x.id === m.foodId) : undefined;
    if (f) return fromFood(f, m.servings);
    const items = m.items?.length ? m.items : [{ name: m.name, macros: m.macros }];
    return { title: m.name, source: m.source ?? 'manual', confidence: m.confidence ?? 'medium', basis: m.basis ?? 'Logged before', place: m.place, recipeId: m.recipeId, servings: 1, items, factors: items.map(() => 1), save: false };
  };

  const tile = (mode: Mode, icon: string, title: string, sub: string, needsAi = false) => (
    <button className="tile" onClick={() => onMode(mode)} style={{ border: '1px solid var(--line)', padding: 14, borderRadius: 18, opacity: needsAi && !ai ? 0.55 : 1 }}>
      <Icon name={icon} size={24} color="var(--green)" />
      <span><b className="small" style={{ display: 'block' }}>{title}</b><span className="xs muted">{sub}</span></span>
    </button>
  );

  return (
    <>
      <div className="grid2">
        {tile('barcode', 'barcode', 'Scan barcode', 'Packaged food, exact')}
        {tile('photo', 'camera', 'Photo of plate', 'Claude estimates it', true)}
        {tile('restaurant', 'store', 'Restaurant', 'Place + what you got', true)}
        {tile('describe', 'pencil', 'Describe it', '“2 eggs and toast”', true)}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="chip" onClick={() => onMode('label')}><Icon name="receipt" size={14} /> Nutrition label</button>
        <button className="chip" onClick={() => onMode('manual')}><Icon name="plus" size={14} /> Enter numbers</button>
      </div>
      {!ai && <AiSetupNote />}

      <input className="input" placeholder="Search your foods and recipes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search foods and recipes" />
      {n && (
        <div className="card tight">
          {results.length === 0 && <div className="small muted" style={{ padding: '12px 0' }}>Nothing saved by that name. Try a photo or describe it.</div>}
          {results.map((r) => (
            <button key={r.key} className="list-row" style={{ border: 'none', borderBottom: '1px solid #EEF1EE', background: 'none', width: '100%', textAlign: 'left' }} onClick={() => onDraft(r.draft())}>
              <span className="grow"><span className="small" style={{ fontWeight: 600 }}>{r.name}</span><br /><span className="xs muted">{r.sub}</span></span>
              <Icon name="next" size={16} />
            </button>
          ))}
        </div>
      )}

      {!n && recent.length > 0 && (
        <section className="card tight">
          <h2 className="h2" style={{ padding: '10px 0 4px' }}>Recent</h2>
          {recent.map((m) => (
            <div key={m.id} className="list-row">
              <button className="grow" style={{ border: 'none', background: 'none', textAlign: 'left', padding: 0 }} onClick={() => onDraft(draftFromMeal(m))}>
                <span className="small" style={{ fontWeight: 600 }}>{m.name}</span><br />
                <span className="xs muted">{Math.round(m.macros.kcal)} kcal · {Math.round(m.macros.p)} g protein{m.source ? ` · ${SOURCE_LABEL[m.source]}` : ''}</span>
              </button>
              <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label={`Log ${m.name} again`} onClick={() => relog(m)}><Icon name="plus" size={18} /></button>
            </div>
          ))}
        </section>
      )}

      {!n && myFoods.length > 0 && (
        <section className="card tight">
          <h2 className="h2" style={{ padding: '10px 0 4px' }}>My foods</h2>
          {myFoods.slice(0, 10).map((f) => (
            <button key={f.id} className="list-row" style={{ border: 'none', borderBottom: '1px solid #EEF1EE', background: 'none', width: '100%', textAlign: 'left' }} onClick={() => onDraft(fromFood(f))}>
              <span className="grow"><span className="small" style={{ fontWeight: 600 }}>{f.name}</span><br /><span className="xs muted">{f.servingLabel} · {f.macros.kcal} kcal{f.uses > 1 ? ` · logged ${f.uses}×` : ''}</span></span>
              <Icon name="next" size={16} />
            </button>
          ))}
        </section>
      )}
      {flash && <div className="toast" role="status">{flash}</div>}
    </>
  );
}

function PhotoMode({ ai, busy, onEstimate }: { ai: boolean; busy: boolean; onEstimate: (b64: string, note: string, place: string) => void }) {
  const [photo, setPhoto] = useState<{ b64: string; url: string } | null>(null);
  const [note, setNote] = useState('');
  const [place, setPlace] = useState('');
  if (!ai) return <AiSetupNote />;
  return (
    <section className="card">
      <h2 className="h2">Photo of your plate</h2>
      {photo ? <img src={photo.url} alt="Your meal" className="photo-preview" /> : <div className="small muted">Take it from above with the whole plate in view. A fork or your hand in the shot helps with portion size.</div>}
      <PhotoButton className={`btn ${photo ? '' : 'primary'} block`} label={<><Icon name="camera" size={18} /> {photo ? 'Retake' : 'Take a photo'}</>} onPhoto={(b64, url) => setPhoto({ b64, url })} />
      {photo && (
        <>
          <label className="field">Where’s it from? (optional, makes chain food exact)<input className="input" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Chipotle, Mom’s, homemade" /></label>
          <label className="field">Anything it can’t see? (optional)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. ate about half, cooked in butter" /></label>
          <button className="btn primary block" disabled={busy} onClick={() => onEstimate(photo.b64, note.trim(), place.trim())}>Estimate calories</button>
        </>
      )}
    </section>
  );
}

function RestaurantMode({ ai, busy, onEstimate }: { ai: boolean; busy: boolean; onEstimate: (place: string, order: string, photo?: string) => void }) {
  const [place, setPlace] = useState('');
  const [order, setOrder] = useState('');
  const [photo, setPhoto] = useState<{ b64: string; url: string } | null>(null);
  if (!ai) return <AiSetupNote />;
  return (
    <section className="card">
      <h2 className="h2">Restaurant or takeout</h2>
      <label className="field">Restaurant<input className="input" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Chipotle, Chick-fil-A, Panda Express" /></label>
      <label className="field">What you got, with sizes and extras
        <textarea className="input" style={{ minHeight: 90 }} value={order} onChange={(e) => setOrder(e.target.value)} placeholder="e.g. chicken burrito bowl, white rice, black beans, fajita veggies, mild salsa, cheese, no sour cream" />
      </label>
      {photo && <img src={photo.url} alt="Your order" className="photo-preview" />}
      <PhotoButton className="btn block" label={<><Icon name="camera" size={18} /> {photo ? 'Retake photo' : 'Add a photo (optional)'}</>} onPhoto={(b64, url) => setPhoto({ b64, url })} />
      <button className="btn primary block" disabled={busy || !place.trim() || order.trim().length < 3} onClick={() => onEstimate(place.trim(), order.trim(), photo?.b64)}>Look it up</button>
      <div className="xs muted">For big chains Claude uses their published nutrition, so it’s close to exact. Local spots are estimated.</div>
    </section>
  );
}

function DescribeMode({ ai, busy, onEstimate }: { ai: boolean; busy: boolean; onEstimate: (text: string) => void }) {
  const [text, setText] = useState('');
  if (!ai) return <AiSetupNote />;
  return (
    <section className="card">
      <h2 className="h2">Describe what you ate</h2>
      <textarea className="input" style={{ minHeight: 110 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 2 scrambled eggs with cheese, 1 slice sourdough with butter, black coffee" aria-label="What you ate" />
      <div className="xs muted">Amounts make it more accurate: “1 cup”, “a fist-sized portion”, “half the bowl”.</div>
      <button className="btn primary block" disabled={busy || text.trim().length < 3} onClick={() => onEstimate(text.trim())}>Estimate calories</button>
    </section>
  );
}

function ManualMode({ onDone }: { onDone: (d: Draft) => void }) {
  const [m, setM] = useState({ name: '', kcal: '', p: '', c: '', f: '' });
  return (
    <section className="card">
      <h2 className="h2">Enter the numbers</h2>
      <label className="field">Name<input className="input" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="e.g. Protein bar" /></label>
      <div className="grid4">
        {(['kcal', 'p', 'c', 'f'] as const).map((k) => (
          <label key={k} className="field">{k === 'kcal' ? 'Calories' : k === 'p' ? 'Protein g' : k === 'c' ? 'Carbs g' : 'Fat g'}
            <input className="input" inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>
        ))}
      </div>
      <button className="btn primary block" disabled={!m.name.trim() || !m.kcal} onClick={() => {
        const macros = { kcal: +m.kcal || 0, p: +m.p || 0, c: +m.c || 0, f: +m.f || 0 };
        onDone({ title: m.name.trim(), source: 'manual', confidence: 'high', basis: 'Entered by you', servings: 1, items: [{ name: m.name.trim(), macros }], factors: [1], save: true });
      }}>Next</button>
    </section>
  );
}

// ---------------------------------------------------------------------------
const STEPS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const stepUp = (v: number) => STEPS.find((x) => x > v + 1e-9) ?? v + 1;
const stepDown = (v: number) => [...STEPS].reverse().find((x) => x < v - 1e-9) ?? 0;
const fmtFactor = (f: number) => (f === 0 ? 'Skip' : f === 1 ? 'As shown' : `×${f}`);

function Review({ draft: d, setDraft, slot, setSlot, onBack, onLog }: { draft: Draft; setDraft: (d: Draft) => void; slot: MealSlot; setSlot: (s: MealSlot) => void; onBack: () => void; onLog: (d: Draft) => void }) {
  const t = totals(d);
  const conf = CONF[d.confidence];
  return (
    <div className="screen no-tabs">
      <BackHeader title="Check and log" sub={SOURCE_LABEL[d.source]} />
      <div className="seg">{MEAL_SLOTS.map((m) => <button key={m} className={slot === m ? 'on' : ''} onClick={() => setSlot(m)}>{m}</button>)}</div>

      <section className="card">
        <label className="field">Name<input className="input" value={d.title} onChange={(e) => setDraft({ ...d, title: e.target.value })} /></label>
        <MacroGrid m={t} />
        <div className="row xs" style={{ gap: 8 }}>
          <b className={conf.cls}>{conf.label}</b><span className="muted">· {d.basis}</span>
        </div>
      </section>

      {d.food ? (
        <section className="card">
          <h2 className="h2">How much?</h2>
          <div className="between">
            <span className="small muted2">Servings of {d.food.servingLabel}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Less" onClick={() => setDraft({ ...d, grams: undefined, servings: Math.max(0.25, stepDown(d.servings)) })}>−</button>
              <b style={{ minWidth: 44, textAlign: 'center' }}>{d.grams ? '—' : d.servings}</b>
              <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="More" onClick={() => setDraft({ ...d, grams: undefined, servings: stepUp(d.servings) })}>+</button>
            </div>
          </div>
          {d.food.per100g && (
            <label className="field">Or weigh it (grams)
              <input className="input" inputMode="decimal" value={d.grams ?? ''} placeholder={d.food.servingGrams ? `${Math.round(d.food.servingGrams * d.servings)}` : 'grams'} onChange={(e) => setDraft({ ...d, grams: parseFloat(e.target.value) > 0 ? parseFloat(e.target.value) : undefined })} />
            </label>
          )}
          <div className="xs muted">A food scale is the single biggest accuracy boost for weight loss.</div>
        </section>
      ) : (
        <section className="card">
          <div className="between"><h2 className="h2">What’s in it</h2><span className="xs muted">Adjust anything that looks off</span></div>
          {d.items.map((it, i) => {
            const f = d.factors[i];
            const scaled = scaleItem(it, f);
            return (
              <div key={i} className="row" style={{ alignItems: 'center', opacity: f === 0 ? 0.45 : 1 }}>
                <div className="grow">
                  <div className="small" style={{ fontWeight: 600, textDecoration: f === 0 ? 'line-through' : 'none' }}>{it.name}</div>
                  <div className="xs muted">{scaled.grams ? `${scaled.grams} g · ` : ''}{Math.round(scaled.macros.kcal)} kcal · {Math.round(scaled.macros.p)} g protein</div>
                </div>
                <div className="row" style={{ gap: 4 }}>
                  <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Less ${it.name}`} onClick={() => { const fs = [...d.factors]; fs[i] = stepDown(f); setDraft({ ...d, factors: fs }); }}>−</button>
                  <span className="xs" style={{ minWidth: 58, textAlign: 'center', fontWeight: 600 }}>{fmtFactor(f)}</span>
                  <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`More ${it.name}`} onClick={() => { const fs = [...d.factors]; fs[i] = stepUp(f); setDraft({ ...d, factors: fs }); }}>+</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <label className="row small card" style={{ flexDirection: 'row' }}>
        <input type="checkbox" checked={d.save} onChange={() => setDraft({ ...d, save: !d.save })} />
        <span className="grow">Save to My foods for one-tap logging next time</span>
      </label>

      <div className="bottom-bar">
        <button className="btn" onClick={onBack}>Back</button>
        <button className="btn primary" disabled={t.kcal <= 0} onClick={() => onLog(d)}>Log {t.kcal} kcal</button>
      </div>
    </div>
  );
}
