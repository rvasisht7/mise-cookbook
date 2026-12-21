import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, MacroGrid, Sheet } from '../components/ui';
import { addMacros, checkRecipe, DAY, money, recipeCostPerServing, remainingToday, scoreRecipe, todayStr, ZERO } from '../lib/core';
import { allRecipes, cuisinesOf, peopleView, useStore } from '../lib/store';
import { COURSES, type SortMode } from '../types';

const SORTS: { mode: SortMode; label: string; hint: string }[] = [
  { mode: 'best', label: 'Best match', hint: 'Your taste, fridge, cost and goals together' },
  { mode: 'fridge', label: 'Uses my fridge', hint: 'Fewest things to buy' },
  { mode: 'cheapest', label: 'Cheapest', hint: 'Lowest cost per serving' },
  { mode: 'quickest', label: 'Quickest', hint: 'Shortest and easiest' },
  { mode: 'protein', label: 'Hit my protein', hint: 'Closes today’s protein gap' }
];
const SKIP_HIDE_DAYS = 7;

export function useFilterSummary() {
  const s = useStore();
  const equipment = s.equipment;
  const people = peopleView(s);
  const others = people.filter((p) => p.active && !p.isMe);
  const me = people.find((p) => p.isMe);
  const off = Object.entries(equipment).filter(([, v]) => !v).map(([k]) => k);
  const parts = [others.length ? `Me + ${others.map((o) => o.name).join(', ')}` : 'Just me'];
  if (off.includes('Grill')) parts.push('No grill');
  else if (off.length) parts.push(`${off.length} tools off`);
  const avoids = me?.avoid.length ?? 0;
  if (avoids) parts.push(`${avoids} avoid${avoids === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

export default function Discover() {
  const s = useStore();
  const nav = useNavigate();
  const [sortOpen, setSortOpen] = useState(false);
  const [cuisineOpen, setCuisineOpen] = useState(false);
  const summary = useFilterSummary();
  const today = todayStr();

  const { ranked, hidden } = useMemo(() => {
    const eaten = s.meals.filter((m) => m.date === today).reduce((a, m) => addMacros(a, m.macros), ZERO);
    const remaining = remainingToday(s.goals, eaten);
    const ctx = { equipment: s.equipment, people: peopleView(s), maxTimeMin: s.settings.maxTimeMin, maxCostPerServing: s.settings.maxCostPerServing };
    const now = Date.now();
    let hidden = 0;
    const pool = allRecipes(s).filter((r) => {
      if (s.course !== 'All' && r.course !== s.course) return false;
      if (s.cuisines.length && !s.cuisines.includes(r.cuisine)) return false;
      if (!checkRecipe(r, ctx, recipeCostPerServing(r, s.prices)).ok) { hidden++; return false; }
      const sw = s.swipes[r.id];
      if (sw?.liked) return false; // it's in your cookbook already
      if (sw && !sw.liked && now - sw.at < SKIP_HIDE_DAYS * DAY) return false;
      return true;
    });
    const ranked = pool
      .map((r) => scoreRecipe(r, { taste: s.taste, inventory: s.inventory, prices: s.prices, remaining, goals: s.goals, mode: s.mode }))
      .sort((a, b) => b.score - a.score);
    return { ranked, hidden };
  }, [s, today]);

  const top = ranked[0];
  const likedToday = Object.values(s.swipes).filter((x) => x.liked && x.at > Date.now() - DAY).length;

  return (
    <div className="screen">
      <div className="between">
        <h1 className="h1">Discover</h1>
        <div className="row">
          <span className="small muted row" style={{ gap: 6 }}><Icon name="heart" size={16} color="var(--green)" />{likedToday} liked today</span>
          <Link to="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" size={20} /></Link>
        </div>
      </div>

      <div className="chips">
        {(['All', ...COURSES] as const).map((c) => (
          <button key={c} className={`chip ${s.course === c ? 'on' : ''}`} onClick={() => s.set({ course: c })}>{c}</button>
        ))}
      </div>

      <div className="chips small">
        <Link to="/filters" className="chip" style={{ background: 'var(--green-soft)', borderColor: 'transparent', textDecoration: 'none' }}>
          <Icon name="filter" size={14} stroke={2.4} />{summary}
        </Link>
        <button className={`chip ${s.cuisines.length ? 'on' : ''}`} onClick={() => setCuisineOpen(true)}>
          {s.cuisines.length === 0 ? 'All cuisines' : s.cuisines.length === 1 ? s.cuisines[0] : `${s.cuisines[0]} +${s.cuisines.length - 1}`}
        </button>
        <button className="chip" onClick={() => setSortOpen(true)}>{SORTS.find((x) => x.mode === s.mode)?.label} ▾</button>
      </div>

      {top ? (
        <SwipeCard
          key={top.recipe.id}
          onLike={() => s.swipe(top.recipe, true)}
          onSkip={() => s.swipe(top.recipe, false)}
          onOpen={() => nav(`/recipe/${top.recipe.id}`)}
        >
          <div className="swipe-hero" style={{ background: top.recipe.color }}>
            <div className="between xs">
              <span className="pill">{top.recipe.cuisine} · {top.recipe.course}</span>
              <span style={{ fontWeight: 600 }}>{ranked.length} to go</span>
            </div>
            <h2>{top.recipe.name}</h2>
          </div>
          <div className="col" style={{ padding: '16px 18px', gap: 12 }}>
            <div className="small muted" style={{ lineHeight: 1.4 }}>{top.why}</div>
            <div className="row small wrap" style={{ gap: 14, fontWeight: 500 }}>
              <span>{top.recipe.timeMin} min</span>
              <span>{money(top.cost)} / serving</span>
              <span>{top.recipe.equipment.length ? top.recipe.equipment.join(', ') : 'No cooking'}</span>
            </div>
            {top.match.need > 0 && (
              <div className="col" style={{ gap: 6 }}>
                <div className="small" style={{ fontWeight: 600, color: 'var(--green)' }}>
                  {top.match.have} of {top.match.need} ingredients in your kitchen
                </div>
                <div className="bar" style={{ height: 6 }}><div style={{ width: `${top.match.ratio * 100}%` }} /></div>
              </div>
            )}
            <MacroGrid m={top.macros} />
          </div>
        </SwipeCard>
      ) : (
        <div className="card empty">
          <b style={{ color: 'var(--ink)' }}>You’ve seen everything that fits right now</b>
          <span className="small">{hidden ? `${hidden} dishes are hidden by your filters. ` : ''}{s.cuisines.length ? `Only showing ${s.cuisines.join(', ')}. ` : ''}Skipped dishes come back after a week.</span>
          <div className="row">
            <button className="btn sm" onClick={() => s.set({ swipes: Object.fromEntries(Object.entries(s.swipes).filter(([, v]) => v.liked)) })}>Show skipped again</button>
            <Link to="/import" className="btn sm dark">Add a recipe</Link>
          </div>
        </div>
      )}

      {top && (
        <div className="swipe-actions">
          <button className="round" aria-label="Skip dish" onClick={() => s.swipe(top.recipe, false)}><Icon name="x" size={26} stroke={2.2} /></button>
          <Link className="round mid" aria-label="Open recipe" to={`/recipe/${top.recipe.id}`}><Icon name="book" size={22} /></Link>
          <button className="round like" aria-label="Like dish" onClick={() => s.swipe(top.recipe, true)}><Icon name="heart" size={26} fill="#fff" color="#fff" /></button>
        </div>
      )}
      {top && hidden > 0 && <div className="xs muted" style={{ textAlign: 'center' }}>{hidden} hidden by your filters</div>}

      <Sheet open={cuisineOpen} onClose={() => setCuisineOpen(false)} title="Cuisines">
        <div className="small muted">Pick one or more. Leave all off to see everything.</div>
        <div className="row wrap" style={{ gap: 8 }}>
          {cuisinesOf(allRecipes(s)).map((c) => {
            const on = s.cuisines.includes(c);
            return <button key={c} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => s.set({ cuisines: on ? s.cuisines.filter((x) => x !== c) : [...s.cuisines, c] })}>{c} <span style={{ opacity: 0.65 }}>{allRecipes(s).filter((r) => r.cuisine === c).length}</span></button>;
          })}
        </div>
        <div className="row">
          <button className="btn grow" onClick={() => s.set({ cuisines: [] })}>Show all cuisines</button>
          <button className="btn primary grow" onClick={() => setCuisineOpen(false)}>Done</button>
        </div>
      </Sheet>

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Rank dishes by">
        <div className="card tight">
          {SORTS.map((o) => (
            <button key={o.mode} className="list-row" style={{ border: 'none', background: 'none', textAlign: 'left', width: '100%', borderBottom: '1px solid #EEF1EE' }}
              onClick={() => { s.set({ mode: o.mode }); setSortOpen(false); }}>
              <div className="grow"><div style={{ fontWeight: 600 }}>{o.label}</div><div className="xs muted">{o.hint}</div></div>
              {s.mode === o.mode && <Icon name="check" color="var(--green)" stroke={2.6} />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function SwipeCard({ children, onLike, onSkip, onOpen }: { children: React.ReactNode; onLike: () => void; onSkip: () => void; onOpen: () => void }) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);

  const finish = (dir: 1 | -1) => {
    setLeaving(dir);
    setTimeout(() => (dir === 1 ? onLike() : onSkip()), 180);
  };

  return (
    <div
      className="swipe-card"
      style={{ transform: leaving ? `translateX(${leaving * 520}px) rotate(${leaving * 18}deg)` : `translateX(${dx}px) rotate(${dx / 20}deg)`, transition: start.current ? 'none' : 'transform .2s' }}
      onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved.current = false; }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const d = e.clientX - start.current.x;
        if (Math.abs(d) > 8) { moved.current = true; (e.currentTarget as HTMLElement).setPointerCapture(start.current.id); }
        setDx(d);
      }}
      onPointerUp={() => {
        const d = dx;
        start.current = null;
        if (d > 110) finish(1);
        else if (d < -110) finish(-1);
        else { setDx(0); if (!moved.current) onOpen(); }
      }}
      onPointerCancel={() => { start.current = null; setDx(0); }}
    >
      {children}
      {dx > 40 && <div className="stamp like" style={{ opacity: Math.min(1, dx / 110) }}>LIKE</div>}
      {dx < -40 && <div className="stamp nope" style={{ opacity: Math.min(1, -dx / 110) }}>SKIP</div>}
    </div>
  );
}
