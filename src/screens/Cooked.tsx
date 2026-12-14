import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackHeader, Icon } from '../components/ui';
import { INGREDIENTS, formatAmount } from '../data/ingredients';
import { deductRecipe, recipeMacros, roundMacros, scaleMacros } from '../lib/core';
import { findRecipe, useStore } from '../lib/store';

export default function Cooked() {
  const { id } = useParams();
  const recipe = findRecipe(id);
  const s = useStore();
  const nav = useNavigate();
  const [batches, setBatches] = useState(1);
  const [ate, setAte] = useState(1);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState(s.cooked[id ?? '']?.note ?? '');

  const preview = useMemo(() => (recipe ? deductRecipe(s.inventory, recipe, batches) : null), [recipe, s.inventory, batches]);
  if (!recipe || !preview) return <div className="screen"><BackHeader title="Recipe not found" /></div>;

  const per = recipeMacros(recipe);
  const made = recipe.servings * batches;
  const leftovers = Math.max(0, made - ate);
  const eaten = roundMacros(scaleMacros(per, ate));

  const save = () => {
    s.finishCooking(recipe, { batches, ateServings: ate, rating: rating || undefined, note: note.trim() || undefined, macrosPerServing: per });
    nav('/track');
  };

  return (
    <div className="screen no-tabs">
      <BackHeader title={recipe.name} sub={<span style={{ color: 'var(--green)', fontWeight: 600 }}>Done cooking</span>} />

      <div className="card">
        <div className="between">
          <h2 className="h2">Servings made</h2>
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Less" onClick={() => setBatches(Math.max(0.5, batches - 0.5))}>−</button>
            <b style={{ minWidth: 70, textAlign: 'center' }}>{made} servings</b>
            <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label="More" onClick={() => setBatches(batches + 0.5)}>+</button>
          </div>
        </div>
        <h2 className="h2">How much did you eat?</h2>
        <div className="grid4" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
          {[0, 0.5, 1, 1.5, 2].map((o) => (
            <button key={o} className={`chip ${ate === o ? 'on' : ''}`} style={{ justifyContent: 'center', height: 44, borderRadius: 12 }} onClick={() => setAte(o)}>{o === 0 ? 'None' : o}</button>
          ))}
        </div>
        <div className="between small muted2"><span>{eaten.kcal} kcal · {eaten.p} g protein</span><span>{made} made</span></div>
      </div>

      <div className="card">
        <h2 className="h2">Fridge update</h2>
        {preview.used.length === 0 && <div className="small muted">None of these ingredients are tracked in your Fridge yet, so nothing changes there.</div>}
        {preview.used.map((u) => (
          <div key={u.key} className="between small">
            <span>{(INGREDIENTS[u.key]?.name ?? u.name).replace(/\s*\(.*\)$/, '')}</span>
            <span className={u.left <= 0.001 ? 'tone-red' : 'muted2'} style={{ fontWeight: u.left <= 0.001 ? 600 : 400 }}>
              −{formatAmount(u.key, u.amount, u.unit)} · {u.left <= 0.001 ? 'out' : `${formatAmount(u.key, u.left, u.unit)} left`}
            </span>
          </div>
        ))}
        {leftovers > 0 && <div className="between small"><span>Leftover {recipe.name}</span><span className="tone-green" style={{ fontWeight: 600 }}>+{leftovers} serving{leftovers === 1 ? '' : 's'} · eat within 4 days</span></div>}
        {preview.ranOut.length > 0 && <div className="note">{preview.ranOut.map((k) => INGREDIENTS[k].name.replace(/\s*\(.*\)$/, '')).join(', ')} will go on your grocery list.</div>}
      </div>

      <div className="card">
        <h2 className="h2">How was it?</h2>
        <div className="row" style={{ gap: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className="icon-btn" style={{ borderRadius: 12, width: 48, height: 48 }} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={rating >= n} onClick={() => setRating(n)}>
              <Icon name="star" size={24} stroke={1.8} color="var(--amber)" fill={n <= rating ? '#F2B544' : 'none'} />
            </button>
          ))}
        </div>
        <label className="field">Note for next time
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. more garlic, less vinegar" />
        </label>
        <div className="xs muted">Ratings teach Discover more than swipes do.</div>
      </div>

      <div className="bottom-bar">
        <button className="btn primary" onClick={save}>Save to Track and Cookbook</button>
      </div>
    </div>
  );
}
