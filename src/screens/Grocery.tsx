import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, Icon, useToast } from '../components/ui';
import { buyAmount, INGREDIENTS, formatAmount } from '../data/ingredients';
import { costOf, money, norm, unitPrice } from '../lib/core';
import { useStore } from '../lib/store';

export default function Grocery() {
  const s = useStore();
  const [store, setStore] = useState(s.settings.homeStore || s.settings.stores[0]);
  const [q, setQ] = useState('');
  const [toast, setToast] = useToast();

  const open = s.grocery;
  const meals = [...new Set(open.flatMap((g) => g.forRecipes).filter((r) => r !== 'Restock' && r !== 'Ran out' && r !== 'Added'))];

  const totals = useMemo(() => Object.fromEntries(s.settings.stores.map((st) => [st, open.reduce((a, g) => a + costOf(s.prices, g.key, g.name, g.amount, g.unit, st), 0)])), [open, s.prices, s.settings.stores]);
  const total = totals[store] ?? 0;
  const cheapest = Object.entries(totals).sort((a, b) => a[1] - b[1])[0];
  const fromReceipts = open.filter((g) => unitPrice(s.prices, g.key, g.name, store).source === 'this-store').length;
  const budget = s.settings.weeklyBudget;

  // items that are clearly cheaper at another store, according to your receipts
  const swaps = useMemo(() => open.flatMap((g) => {
    const here = unitPrice(s.prices, g.key, g.name, store);
    let best: { store: string; save: number } | null = null;
    for (const st of s.settings.stores) {
      if (st === store) continue;
      const there = unitPrice(s.prices, g.key, g.name, st);
      if (there.source !== 'this-store' || here.source === 'estimate') continue;
      const save = costOf(s.prices, g.key, g.name, g.amount, g.unit, store) - costOf(s.prices, g.key, g.name, g.amount, g.unit, st);
      if (save > 0.3 && (!best || save > best.save)) best = { store: st, save };
    }
    return best ? [{ name: g.name, ...best }] : [];
  }), [open, s.prices, s.settings.stores, store]);

  const suggestions = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    return Object.values(INGREDIENTS).filter((i) => !i.staple && norm(i.name).includes(n)).slice(0, 5);
  }, [q]);

  const addItem = (key?: string) => {
    const info = key ? INGREDIENTS[key] : undefined;
    const name = info?.name ?? q.trim();
    if (!name) return;
    s.addToGrocery([{ key, name, amount: info ? buyAmount(info.key, 1) : 1, unit: info?.unit ?? 'piece', forRecipes: ['Added'] }]);
    setQ('');
  };

  const checkedCount = open.filter((g) => g.checked).length;

  return (
    <div className="screen">
      <div>
        <h1 className="h1">Grocery list</h1>
        <div className="small muted">{meals.length ? `For ${meals.length} planned meal${meals.length === 1 ? '' : 's'}` : 'Add missing ingredients from any recipe'}</div>
      </div>

      {open.length > 0 && (
        <>
          <div className="row" style={{ gap: 8 }}>
            {s.settings.stores.map((st) => (
              <button key={st} onClick={() => setStore(st)} className={`chip ${st === store ? 'on' : ''}`} style={{ flex: 1, height: 52, borderRadius: 14, flexDirection: 'column', justifyContent: 'center', gap: 1 }}>
                <span>{st}</span><span style={{ fontWeight: 500, fontSize: 12 }}>{money(totals[st] ?? 0)}</span>
              </button>
            ))}
          </div>

          <div className="card">
            <div className="between" style={{ alignItems: 'baseline' }}>
              <div><span className="display" style={{ fontSize: 32 }}>{money(total)}</span><span className="small muted"> estimated</span></div>
              <span className="small muted">Budget {money(budget)}/week</span>
            </div>
            <Bar pct={(total / budget) * 100} color={total > budget ? 'var(--red)' : undefined} />
            <div className="between small">
              <span className="muted2">{fromReceipts} of {open.length} prices from your {store} receipts</span>
              <span style={{ fontWeight: 600, color: total > budget ? 'var(--red-ink)' : 'var(--green)' }}>{total > budget ? `${money(total - budget)} over` : `${money(budget - total)} left`}</span>
            </div>
            <div className="note">
              {s.prices.length === 0
                ? 'Every store shows the same estimate until you scan receipts. Each receipt teaches the app what that store really charges.'
                : <>{cheapest && cheapest[0] !== store && cheapest[1] < total - 0.5 ? `${cheapest[0]} would save about ${money(total - cheapest[1])} on this list.` : `${store} looks cheapest for this list.`}
                  {fromReceipts < open.length && ' Items without a receipt from a store use estimates.'}</>}
            </div>
          </div>
        </>
      )}

      <form className="col" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); addItem(suggestions[0]?.key); }}>
        <input className="input" placeholder="Add an item" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Add an item" />
        {suggestions.length > 0 && (
          <div className="row wrap" style={{ gap: 6 }}>
            {suggestions.map((sg) => <button type="button" key={sg.key} className="chip" onClick={() => addItem(sg.key)}>{sg.name}</button>)}
            <button type="button" className="chip" onClick={() => addItem()}>“{q.trim()}”</button>
          </div>
        )}
      </form>

      {open.length === 0 ? (
        <div className="card empty">
          <b style={{ color: 'var(--ink)' }}>Your list is empty</b>
          <span className="small">Open a recipe and tap “Add missing to grocery list”, or plan meals from your Cookbook. Things you run out of land here automatically.</span>
          <Link to="/cookbook" className="btn sm dark">Plan from Cookbook</Link>
        </div>
      ) : (
        <div className="card tight">
          {open.map((g) => (
            <div key={g.id} className="list-row">
              <button className={`check-box ${g.checked ? 'on' : ''}`} aria-label={`${g.checked ? 'Uncheck' : 'Check off'} ${g.name}`} aria-pressed={g.checked} onClick={() => s.toggleGrocery(g.id)}>
                {g.checked && <Icon name="check" size={14} stroke={3.5} color="#fff" />}
              </button>
              <div className="grow">
                <div className="small" style={{ fontWeight: 600, textDecoration: g.checked ? 'line-through' : 'none', color: g.checked ? '#5F6A63' : undefined }}>
                  {g.name.replace(/\s*\(.*\)$/, '')} <span className="muted" style={{ fontWeight: 400 }}>· {formatAmount(g.key, g.amount, g.unit)}</span>
                </div>
                <div className="xs muted">For {g.forRecipes.join(', ').replace('Added', 'you').replace('Ran out', 'restock (ran out)')}</div>
              </div>
              <span className="small" style={{ fontWeight: 600 }}>{g.key ? money(costOf(s.prices, g.key, g.name, g.amount, g.unit, store)) : '—'}</span>
              <button className="icon-btn" style={{ width: 32, height: 32, border: 'none' }} aria-label={`Remove ${g.name}`} onClick={() => s.removeGrocery(g.id)}><Icon name="x" size={14} /></button>
            </div>
          ))}
        </div>
      )}

      {swaps.length > 0 && (
        <div className="banner amber">
          <b className="small">Ways to save</b>
          {swaps.slice(0, 4).map((w) => (
            <div key={w.name} className="between small"><span>{w.name.replace(/\s*\(.*\)$/, '')} is cheaper at {w.store}</span><b className="tone-green">−{money(w.save)}</b></div>
          ))}
        </div>
      )}

      {checkedCount > 0 && (
        <button className="btn primary" onClick={() => { const n = s.moveCheckedToFridge(); setToast(`Moved ${n} item${n === 1 ? '' : 's'} to your Fridge`); }}>
          Done shopping: put {checkedCount} item{checkedCount === 1 ? '' : 's'} away
        </button>
      )}
      <div className="grid2">
        <Link to="/scan/groceries" className="btn dark"><Icon name="camera" size={18} /> Photo check</Link>
        <Link to="/scan/receipt" className="btn"><Icon name="receipt" size={18} /> Scan receipt</Link>
      </div>
      <div className="xs muted" style={{ textAlign: 'center' }}>Prices are estimates until you scan receipts. They’re saved per store and only used on this phone.</div>
      {toast}
    </div>
  );
}
