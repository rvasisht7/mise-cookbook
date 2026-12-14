import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AiSetupNote, BackHeader, MacroGrid } from '../components/ui';
import { aiReady, importRecipe } from '../lib/claude';
import { recipeMacros } from '../lib/core';
import { useStore } from '../lib/store';
import type { Recipe } from '../types';

export default function Import() {
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Recipe | null>(null);
  const s = useStore();
  const nav = useNavigate();

  const run = async () => {
    setLoading(true); setError('');
    try { setDraft(await importRecipe(text, source.trim() || undefined)); } catch (e) { setError((e as Error).message); }
    setLoading(false);
  };

  if (draft) {
    const m = recipeMacros(draft);
    const unknown = draft.ingredients.filter((l) => l.custom).length;
    return (
      <div className="screen no-tabs">
        <BackHeader title={draft.name} sub={`${draft.cuisine} · ${draft.course} · ${draft.servings} servings · ${draft.timeMin} min`} />
        <div className="card">
          <div className="xs muted" style={{ marginBottom: -6 }}>Per serving</div>
          <MacroGrid m={m} />
          {unknown > 0 && <div className="xs muted">{unknown} ingredient{unknown === 1 ? '' : 's'} didn’t match the nutrition table, so their nutrition is an AI estimate.</div>}
          <div className="small">Needs: {draft.equipment.join(', ') || 'no cooking'}</div>
        </div>
        <div className="card">
          <h2 className="h2">Ingredients</h2>
          {draft.ingredients.map((l, i) => <div key={i} className="small">• {l.text}{l.custom ? <span className="muted"> (estimate)</span> : null}</div>)}
        </div>
        <div className="card">
          <h2 className="h2">Steps</h2>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="col small">{draft.steps.map((st, i) => <li key={i}><b>{st.title}.</b> {st.text}</li>)}</ol>
        </div>
        <div className="bottom-bar">
          <button className="btn" onClick={() => setDraft(null)}>Edit text</button>
          <button className="btn primary" onClick={() => { s.set({ myRecipes: [...s.myRecipes, draft], saved: [draft.id, ...s.saved] }); nav(`/recipe/${draft.id}`); }}>Save to Cookbook</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen no-tabs">
      <BackHeader title="Add a recipe" />
      <div className="small muted" style={{ lineHeight: 1.5 }}>Paste a recipe from any website, a family recipe, or rough notes like “mom’s dal: 1 cup lentils, onion…”. Claude turns it into steps with timers, technique tips and macros.</div>
      {!aiReady() && <AiSetupNote />}
      <label className="field">Recipe text
        <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste ingredients and instructions here" style={{ minHeight: 260 }} />
      </label>
      <label className="field">Where it’s from (optional)
        <input className="input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. a website link or “Mom”" />
      </label>
      {error && <div className="banner red small">{error}</div>}
      <div className="bottom-bar">
        <button className="btn primary" disabled={!aiReady() || text.trim().length < 40 || loading} onClick={run}>
          {loading ? <><span className="spinner" /> Reading the recipe…</> : 'Turn into a recipe'}
        </button>
      </div>
    </div>
  );
}
