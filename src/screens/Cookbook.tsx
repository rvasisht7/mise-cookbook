import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Thumb, useToast } from '../components/ui';
import { norm, recipeMacros } from '../lib/core';
import { allRecipes, findRecipe, useStore } from '../lib/store';
import { COURSES, type Recipe } from '../types';

type Tab = 'saved' | 'cooked' | 'mine' | 'all';

export default function Cookbook() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(s.saved.length ? 'saved' : 'all');
  const [q, setQ] = useState('');
  const [toast, setToast] = useToast();

  const lists: Record<Tab, Recipe[]> = useMemo(() => ({
    saved: s.saved.map(findRecipe).filter(Boolean) as Recipe[],
    cooked: Object.entries(s.cooked).sort((a, b) => b[1].last - a[1].last).map(([id]) => findRecipe(id)).filter(Boolean) as Recipe[],
    mine: s.myRecipes,
    all: allRecipes(s)
  }), [s]);

  const n = norm(q);
  const shown = lists[tab].filter((r) => !n || norm(`${r.name} ${r.cuisine} ${r.ingredients.map((i) => i.text).join(' ')} ${s.cooked[r.id]?.note ?? ''}`).includes(n));
  const counts = COURSES.map((c) => ({ c, n: lists[tab].filter((r) => r.course === c).length }));

  const blurb: Record<Tab, string> = {
    saved: 'Dishes you swiped right on and haven’t made yet.',
    cooked: 'What you’ve made, with your rating and notes.',
    mine: 'Recipes you wrote or imported.',
    all: 'Every recipe in the app.'
  };

  return (
    <div className="screen">
      <div className="between">
        <h1 className="h1">Cookbook</h1>
        <Link to="/import" className="btn sm primary">+ Add recipe</Link>
      </div>
      <label className="row" style={{ height: 46, borderRadius: 14, background: '#fff', border: '1px solid var(--line)', padding: '0 12px', gap: 8 }}>
        <Icon name="search" size={18} color="var(--muted)" />
        <span className="sr-only">Search your cookbook</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes, ingredients, notes" style={{ border: 'none', outline: 'none', flex: 1, background: 'transparent' }} />
      </label>
      <div className="seg">
        {(['saved', 'cooked', 'mine', 'all'] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'saved' ? 'Saved' : t === 'cooked' ? 'Cooked' : t === 'mine' ? 'Mine' : 'All'} {lists[t].length}</button>
        ))}
      </div>
      <div className="grid4" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 6 }}>
        {counts.map(({ c, n: count }) => (
          <div key={c} style={{ background: '#fff', borderRadius: 14, padding: '8px 2px', textAlign: 'center' }}>
            <b style={{ fontSize: 17 }}>{count}</b><div style={{ fontSize: 10.5 }} className="muted">{c}</div>
          </div>
        ))}
      </div>
      <div className="small muted">{blurb[tab]}</div>

      {shown.length === 0 ? (
        <div className="card empty">
          {tab === 'saved' ? <><b style={{ color: 'var(--ink)' }}>Nothing saved yet</b><span className="small">Swipe right on dishes in Discover and they land here.</span><Link to="/" className="btn sm dark">Go to Discover</Link></>
            : tab === 'cooked' ? <><b style={{ color: 'var(--ink)' }}>You haven’t cooked anything yet</b><span className="small">Finish a recipe in cook mode to rate it and track it.</span></>
              : tab === 'mine' ? <><b style={{ color: 'var(--ink)' }}>No recipes of your own yet</b><span className="small">Paste a recipe from a website, a family recipe, or your own notes.</span><Link to="/import" className="btn sm dark">Add a recipe</Link></>
                : <span className="small">No matches.</span>}
        </div>
      ) : (
        <div className="col">
          {shown.map((r) => {
            const c = s.cooked[r.id];
            const m = recipeMacros(r);
            return (
              <div key={r.id} className="row" style={{ background: '#fff', borderRadius: 16, padding: 10 }}>
                <Link to={`/recipe/${r.id}`} className="row grow" style={{ textDecoration: 'none' }}>
                  <Thumb color={r.color} name={r.name} />
                  <div className="grow">
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</div>
                    <div className="xs muted">{c ? `Cooked ${c.count}×${c.rating ? ` · rated ${c.rating}/5` : ''}` : `${r.cuisine} · ${r.timeMin} min · ${m.kcal} kcal`}</div>
                    {c?.note ? <div className="xs" style={{ color: 'var(--blue)' }}>Your note: {c.note}</div> : r.source !== 'starter' ? <div className="xs" style={{ color: 'var(--blue)' }}>{r.source === 'imported' ? 'Imported' : 'Your recipe'}</div> : null}
                  </div>
                </Link>
                <button className="btn sm" aria-label={`Plan ${r.name}: add missing ingredients to grocery list`} onClick={() => { const added = s.planRecipe(r); setToast(added ? `${added} item${added === 1 ? '' : 's'} added to Grocery` : 'You have everything for this'); }}>
                  <Icon name="cart" size={16} /> Plan
                </button>
              </div>
            );
          })}
        </div>
      )}
      {toast}
    </div>
  );
}
