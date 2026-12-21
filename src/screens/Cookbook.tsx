import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Stars, Thumb, useToast } from '../components/ui';
import { norm, recipeMacros } from '../lib/core';
import { allRecipes, cuisinesOf, findRecipe, ratingSummary, useStore } from '../lib/store';
import { COURSES, type Recipe } from '../types';

type Tab = 'saved' | 'cooked' | 'top' | 'mine' | 'all';
const TABS: { id: Tab; label: string; blurb: string }[] = [
  { id: 'saved', label: 'Saved', blurb: 'Dishes you swiped right on and haven’t made yet.' },
  { id: 'top', label: 'Top rated', blurb: 'Everything either of you has rated, best first.' },
  { id: 'cooked', label: 'Cooked', blurb: 'What’s been made in this kitchen, most recent first.' },
  { id: 'mine', label: 'Our recipes', blurb: 'Recipes you imported or wrote.' },
  { id: 'all', label: 'All', blurb: 'Every recipe in the app.' }
];

export default function Cookbook() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(s.saved.length ? 'saved' : 'all');
  const [q, setQ] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [course, setCourse] = useState('');
  const [toast, setToast] = useToast();
  const partnerList = Object.entries(s.partners);

  const lists: Record<Tab, Recipe[]> = useMemo(() => {
    const rated = allRecipes(s)
      .map((r) => ({ r, sum: ratingSummary(s, r.id) }))
      .filter((x) => x.sum.count > 0)
      .sort((a, b) => (b.sum.avg ?? 0) - (a.sum.avg ?? 0) || b.sum.count - a.sum.count || a.r.name.localeCompare(b.r.name))
      .map((x) => x.r);
    return {
      saved: s.saved.map(findRecipe).filter(Boolean) as Recipe[],
      cooked: Object.entries(s.cooked).sort((a, b) => b[1].last - a[1].last).map(([id]) => findRecipe(id)).filter(Boolean) as Recipe[],
      top: rated,
      mine: s.myRecipes,
      all: allRecipes(s)
    };
  }, [s]);

  const n = norm(q);
  const inTab = lists[tab];
  const shown = inTab.filter((r) =>
    (!cuisine || r.cuisine === cuisine) && (!course || r.course === course) &&
    (!n || norm(`${r.name} ${r.cuisine} ${r.ingredients.map((i) => i.text).join(' ')} ${s.ratings[r.id]?.note ?? ''}`).includes(n)));
  const cuisines = cuisinesOf(inTab);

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
      <div className="chips">
        {TABS.map((t) => (
          <button key={t.id} className={`chip ${tab === t.id ? 'on' : ''}`} onClick={() => { setTab(t.id); setCuisine(''); }}>
            {t.id === 'top' && <Icon name="star" size={14} fill={tab === t.id ? '#F2B544' : 'none'} color={tab === t.id ? '#F2B544' : 'currentColor'} />}
            {t.label} <span style={{ opacity: 0.65 }}>{lists[t.id].length}</span>
          </button>
        ))}
      </div>
      <div className="grid2">
        <label className="field"><span className="sr-only">Cuisine</span>
          <select className="input" value={cuisine} onChange={(e) => setCuisine(e.target.value)} style={{ height: 40 }}>
            <option value="">All cuisines</option>
            {cuisines.map((c) => <option key={c} value={c}>{c} ({inTab.filter((r) => r.cuisine === c).length})</option>)}
          </select>
        </label>
        <label className="field"><span className="sr-only">Course</span>
          <select className="input" value={course} onChange={(e) => setCourse(e.target.value)} style={{ height: 40 }}>
            <option value="">All courses</option>
            {COURSES.map((c) => <option key={c} value={c}>{c} ({inTab.filter((r) => r.course === c).length})</option>)}
          </select>
        </label>
      </div>
      <div className="small muted">{TABS.find((t) => t.id === tab)!.blurb}</div>

      {shown.length === 0 ? (
        <div className="card empty">
          {cuisine || course || n ? <span className="small">Nothing matches. Try clearing the filters.</span>
            : tab === 'saved' ? <><b style={{ color: 'var(--ink)' }}>Nothing saved yet</b><span className="small">Swipe right on dishes in Discover and they land here.</span><Link to="/" className="btn sm dark">Go to Discover</Link></>
              : tab === 'top' ? <><b style={{ color: 'var(--ink)' }}>No ratings yet</b><span className="small">Rate a dish when you finish cooking it, or from its recipe page.</span></>
                : tab === 'cooked' ? <><b style={{ color: 'var(--ink)' }}>Nothing cooked yet</b><span className="small">Finish a recipe in cook mode to see it here.</span></>
                  : tab === 'mine' ? <><b style={{ color: 'var(--ink)' }}>No recipes of your own yet</b><span className="small">Paste a link, an Instagram reel or your own notes.</span><Link to="/import" className="btn sm dark">Add a recipe</Link></>
                    : <span className="small">No matches.</span>}
        </div>
      ) : (
        <div className="col">
          {shown.map((r, idx) => {
            const c = s.cooked[r.id];
            const sum = ratingSummary(s, r.id);
            const m = recipeMacros(r);
            const alsoLiked = partnerList.filter(([, p]) => p.saved.includes(r.id)).map(([, p]) => p.name);
            return (
              <div key={r.id} className="row" style={{ background: '#fff', borderRadius: 16, padding: 10 }}>
                {tab === 'top' && <b className="display" style={{ width: 22, textAlign: 'center', color: 'var(--muted)' }}>{idx + 1}</b>}
                <Link to={`/recipe/${r.id}`} className="row grow" style={{ textDecoration: 'none' }}>
                  <Thumb color={r.color} name={r.name} />
                  <div className="grow">
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</div>
                    <div className="xs muted">{r.cuisine} · {c ? `cooked ${c.count}×` : `${r.timeMin} min · ${m.kcal} kcal`}</div>
                    {sum.count > 0 && (
                      <>
                        <div className="row xs" style={{ gap: 6, marginTop: 3 }}><Stars value={sum.avg ?? 0} size={13} /><b>{sum.avg!.toFixed(1)}</b>{sum.count > 1 && <span className="muted">avg</span>}</div>
                        <div className="xs muted">{[sum.mine ? `You ★${sum.mine}` : null, ...sum.others.map((o) => `${o.name} ★${o.rating}`)].filter(Boolean).join(' · ')}</div>
                      </>
                    )}
                    {s.ratings[r.id]?.note ? <div className="xs" style={{ color: 'var(--blue)' }}>Your note: {s.ratings[r.id]!.note}</div>
                      : alsoLiked.length ? <div className="xs" style={{ color: 'var(--green-ink)' }}>♥ {alsoLiked.join(', ')} liked this too</div>
                        : r.source !== 'starter' ? <div className="xs" style={{ color: 'var(--blue)' }}>{r.source === 'ai' ? 'Written by Claude from a post' : 'Imported'}</div> : null}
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
