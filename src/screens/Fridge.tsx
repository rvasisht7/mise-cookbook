import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, Sheet, useToast } from '../components/ui';
import { buyAmount, INGREDIENTS, formatAmount } from '../data/ingredients';
import { checkRecipe, DAY, fridgeMatch, freshness, norm, recipeCostPerServing } from '../lib/core';
import { allRecipes, peopleView, SAMPLE_PANTRY, useStore } from '../lib/store';
import type { InventoryItem, Location } from '../types';

const LOCS: { loc: Location; label: string }[] = [{ loc: 'fridge', label: 'Fridge' }, { loc: 'pantry', label: 'Pantry' }, { loc: 'freezer', label: 'Freezer' }];

export function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export default function Fridge() {
  const s = useStore();
  const nav = useNavigate();
  const [loc, setLoc] = useState<Location>('fridge');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [toast, setToast] = useToast();

  const canMake = useMemo(() => {
    const ctx = { equipment: s.equipment, people: peopleView(s), maxTimeMin: s.settings.maxTimeMin, maxCostPerServing: s.settings.maxCostPerServing };
    return allRecipes(s).filter((r) => checkRecipe(r, ctx, recipeCostPerServing(r, s.prices)).ok && fridgeMatch(r, s.inventory).missing.length === 0).length;
  }, [s]);

  const leftovers = s.inventory.filter((x) => x.leftoverOf);
  const items = s.inventory.filter((x) => x.loc === loc && !x.leftoverOf).sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity));
  const groceryOpen = s.grocery.filter((g) => !g.checked);

  return (
    <div className="screen">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="h1">Fridge</h1>
          <div className="xs muted">{s.lastFridgeUpdate ? `Updated ${ago(s.lastFridgeUpdate.at)}, ${s.lastFridgeUpdate.note}` : `${s.inventory.length} items tracked`}</div>
        </div>
        <button className="icon-btn" aria-label="Add an item" onClick={() => setAdding(true)}><Icon name="plus" size={20} stroke={2.2} /></button>
      </div>

      <div className="grid2">
        <Link to="/scan/groceries" className="tile" style={{ background: 'var(--ink)', color: '#fff', textDecoration: 'none', padding: 14, borderRadius: 18 }}>
          <Icon name="cart" size={26} color="#9FD8B8" />
          <span><b className="small" style={{ display: 'block' }}>Check my groceries</b><span className="xs" style={{ color: '#C9D3CD' }}>Photo of the cart or bags</span></span>
        </Link>
        <Link to="/scan/fridge" className="tile" style={{ border: '1px solid var(--line)', textDecoration: 'none', padding: 14, borderRadius: 18 }}>
          <Icon name="fridge" size={26} color="var(--green)" />
          <span><b className="small" style={{ display: 'block' }}>Snap my fridge</b><span className="xs muted">Fix what’s off in one photo</span></span>
        </Link>
      </div>

      {s.inventory.length > 0 && (
        <button className="between" style={{ height: 44, padding: '0 14px', borderRadius: 14, background: 'var(--green-soft)', border: 'none', fontSize: 14 }}
          onClick={() => { s.set({ mode: 'fridge' }); nav('/'); }}>
          <span><b style={{ color: 'var(--green)' }}>{canMake} dish{canMake === 1 ? '' : 'es'}</b> you can make right now</span>
          <Icon name="next" size={18} color="var(--green)" stroke={2.2} />
        </button>
      )}

      {leftovers.length > 0 && (
        <div className="card">
          <h2 className="h2">Leftovers</h2>
          {leftovers.map((l) => {
            const f = freshness(l);
            return (
              <div key={l.id} className="row">
                <div className="grow">
                  <div className="small" style={{ fontWeight: 600 }}>{l.name.replace(/^Leftover /, '')}</div>
                  <div className={`xs tone-${f.tone}`} style={{ fontWeight: 600 }}>{l.amount} serving{l.amount === 1 ? '' : 's'} · {f.daysLeft !== null && f.daysLeft <= 0 ? 'past its best, check it' : `eat within ${f.daysLeft} day${f.daysLeft === 1 ? '' : 's'}`}</div>
                </div>
                <button className="btn sm" onClick={() => { s.eatLeftover(l.id); setToast('Logged 1 serving in Track'); }}>Ate one</button>
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Throw out ${l.name}`} onClick={() => s.removeInventory(l.id)}><Icon name="trash" size={16} /></button>
              </div>
            );
          })}
        </div>
      )}

      <div className="row" style={{ gap: 8 }}>
        {LOCS.map((l) => (
          <button key={l.loc} className={`chip ${loc === l.loc ? 'on' : ''}`} onClick={() => setLoc(l.loc)}>
            {l.label} <span style={{ opacity: 0.7 }}>{s.inventory.filter((x) => x.loc === l.loc && !x.leftoverOf).length}</span>
          </button>
        ))}
      </div>

      {s.inventory.length === 0 ? (
        <div className="card empty">
          <b style={{ color: 'var(--ink)' }}>Your kitchen is empty</b>
          <span className="small">Add items, take a photo of your fridge, or scan a grocery receipt. Want to try the app first?</span>
          <div className="row">
            <button className="btn sm" onClick={() => setAdding(true)}>Add items</button>
            <button className="btn sm dark" onClick={() => { s.addInventory(SAMPLE_PANTRY.map((x) => ({ key: x.key, name: INGREDIENTS[x.key].name, amount: x.amount, unit: INGREDIENTS[x.key].unit }))); setToast('Loaded a sample kitchen. Edit or delete anything.'); }}>Load a sample kitchen</button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="empty small">Nothing in your {loc} yet.</div>
      ) : (
        <div className="grid2">
          {items.map((it) => {
            const f = freshness(it);
            const shelf = (it.key ? INGREDIENTS[it.key]?.shelfDays : 7) ?? 7;
            const pct = f.daysLeft === null ? 100 : Math.max(4, Math.min(100, (f.daysLeft / Math.min(Math.max(shelf, 7), 30)) * 100));
            return (
              <button key={it.id} className="tile" onClick={() => setEditing(it)}>
                <div className="between" style={{ alignItems: 'baseline', gap: 6, width: '100%' }}>
                  <span className="small" style={{ fontWeight: 600 }}>{shortName(it.name)}</span>
                  <span className="xs muted2" style={{ whiteSpace: 'nowrap' }}>{formatAmount(it.key, it.amount, it.unit)}</span>
                </div>
                <div className="bar" style={{ height: 5, width: '100%' }}><div className={`bg-${f.tone}`} style={{ width: `${pct}%` }} /></div>
                <div className={`xs tone-${f.tone}`} style={{ fontWeight: 600 }}>{f.daysLeft === null ? 'Keeps a long time' : f.daysLeft <= 0 ? 'Use today or check it' : f.daysLeft <= 2 ? `Use in ${f.daysLeft} day${f.daysLeft === 1 ? '' : 's'}` : `Good for ${f.daysLeft} days`}</div>
              </button>
            );
          })}
        </div>
      )}

      <Link to="/grocery" className="between" style={{ height: 46, borderRadius: 14, background: '#fff', padding: '0 14px', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
        <span>Grocery list · {groceryOpen.length} item{groceryOpen.length === 1 ? '' : 's'}</span><Icon name="next" size={18} />
      </Link>

      <AddSheet open={adding} onClose={() => setAdding(false)} defaultLoc={loc} onAdded={(n) => setToast(`Added ${n}`)} />
      <EditSheet item={editing} onClose={() => setEditing(null)} />
      {toast}
    </div>
  );
}

const shortName = (n: string) => n.replace(/\s*\(.*\)$/, '');

function AddSheet({ open, onClose, defaultLoc, onAdded }: { open: boolean; onClose: () => void; defaultLoc: Location; onAdded: (name: string) => void }) {
  const add = useStore((s) => s.addInventory);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<'g' | 'lb' | 'oz' | 'piece'>('g');
  const [loc, setLoc] = useState<Location>(defaultLoc);

  const matches = useMemo(() => {
    const n = norm(q);
    return Object.values(INGREDIENTS).filter((i) => !i.staple && (!n || norm(i.name).includes(n) || i.key.includes(n.replace(/ /g, '_')))).slice(0, n ? 8 : 12);
  }, [q]);

  const reset = () => { setQ(''); setPick(null); setCustom(null); setAmount(''); };
  const choose = (key: string) => { const info = INGREDIENTS[key]; setPick(key); setCustom(null); setUnit(info.unit === 'piece' ? 'piece' : 'lb'); setLoc(info.loc); };

  const save = () => {
    const a = parseFloat(amount);
    if (!a || a <= 0) return;
    const grams = unit === 'lb' ? a * 453.6 : unit === 'oz' ? a * 28.35 : a;
    const info = pick ? INGREDIENTS[pick] : undefined;
    const name = info?.name ?? custom ?? q;
    add([{ key: pick ?? undefined, name, amount: unit === 'piece' ? a : grams, unit: unit === 'piece' ? 'piece' : 'g', loc }]);
    onAdded(shortName(name));
    reset();
  };

  const info = pick ? INGREDIENTS[pick] : undefined;
  return (
    <Sheet open={open} onClose={() => { reset(); onClose(); }} title="Add to your kitchen">
      {!pick && custom === null ? (
        <>
          <input className="input" autoFocus placeholder="Search: chicken, eggs, rice…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search ingredients" />
          <div className="card tight">
            {matches.map((m) => (
              <button key={m.key} className="list-row" style={{ border: 'none', borderBottom: '1px solid #EEF1EE', background: 'none', textAlign: 'left', width: '100%' }} onClick={() => choose(m.key)}>
                <span className="grow small">{m.name}</span><span className="xs muted">{m.loc}</span>
              </button>
            ))}
            {q.trim() && <button className="list-row" style={{ border: 'none', background: 'none', textAlign: 'left', width: '100%' }} onClick={() => { setCustom(q.trim()); setUnit('piece'); }}><span className="small">Add “{q.trim()}” as a custom item</span></button>}
          </div>
        </>
      ) : (
        <>
          <div className="small" style={{ fontWeight: 600 }}>{info?.name ?? custom}</div>
          <div className="row">
            <input className="input grow" inputMode="decimal" autoFocus placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" />
            <div className="seg" style={{ flex: '0 0 auto' }}>
              {(info?.unit === 'piece' ? ['piece'] : custom !== null ? ['piece', 'lb', 'oz', 'g'] : ['lb', 'oz', 'g']).map((u) => (
                <button key={u} className={unit === u ? 'on' : ''} style={{ padding: '0 10px' }} onClick={() => setUnit(u as typeof unit)}>{u === 'piece' ? (info?.pieceLabel ?? 'count') : u}</button>
              ))}
            </div>
          </div>
          <div className="seg">{LOCS.map((l) => <button key={l.loc} className={loc === l.loc ? 'on' : ''} onClick={() => setLoc(l.loc)}>{l.label}</button>)}</div>
          <div className="row">
            <button className="btn" onClick={reset}>Back</button>
            <button className="btn primary grow" onClick={save}>Add</button>
          </div>
        </>
      )}
    </Sheet>
  );
}

function EditSheet({ item, onClose }: { item: InventoryItem | null; onClose: () => void }) {
  const s = useStore();
  const [amount, setAmount] = useState('');
  const [id, setId] = useState('');
  if (item && item.id !== id) { setId(item.id); setAmount(String(item.unit === 'g' ? Math.round(item.amount) : item.amount)); }
  if (!item) return null;
  const save = () => { const a = parseFloat(amount); if (a > 0) s.updateInventory(item.id, { amount: a }); onClose(); };
  return (
    <Sheet open onClose={onClose} title={shortName(item.name)}>
      <label className="field">Amount ({item.unit === 'g' ? 'grams' : INGREDIENTS[item.key ?? '']?.pieceLabel ?? 'count'})
        <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <div className="seg">{LOCS.map((l) => <button key={l.loc} className={item.loc === l.loc ? 'on' : ''} onClick={() => { s.updateInventory(item.id, { loc: l.loc, expiresAt: l.loc === 'freezer' ? Date.now() + 90 * DAY : item.expiresAt }); onClose(); }}>{l.label}</button>)}</div>
      <button className="btn primary block" onClick={save}>Save</button>
      <div className="row">
        <button className="btn grow" onClick={() => { s.addToGrocery([{ key: item.key, name: item.name, amount: item.key ? buyAmount(item.key, 1) : 1, unit: item.unit, forRecipes: ['Restock'] }]); onClose(); }}><Icon name="cart" size={16} /> Add to grocery list</button>
        <button className="btn danger" onClick={() => { s.removeInventory(item.id); onClose(); }}><Icon name="trash" size={16} /> Used up</button>
      </div>
    </Sheet>
  );
}
