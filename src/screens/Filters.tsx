import { useState } from 'react';
import { BackHeader, Icon, Sheet } from '../components/ui';
import { uid } from '../lib/core';
import { DEFAULT_EQUIPMENT, peopleView, useStore } from '../lib/store';
import { ALLERGENS, type Allergen, type Person } from '../types';
import { useFilterSummary } from './Discover';

export default function Filters() {
  const s = useStore();
  const summary = useFilterSummary();
  const [editing, setEditing] = useState<Person | null>(null);
  const people = peopleView(s);
  const me = people.find((p) => p.isMe) ?? people[0];
  const [avoidText, setAvoidText] = useState('');

  const savePerson = (p: Person) => {
    const { isMe: _i, active: _a, ...clean } = p;
    const exists = s.people.some((x) => x.id === p.id);
    s.set({ people: exists ? s.people.map((x) => (x.id === p.id ? clean : x)) : [...s.people, clean] });
    setEditing(null);
  };
  const toggleCooking = (id: string) => s.set({ cookingFor: s.cookingFor.includes(id) ? s.cookingFor.filter((x) => x !== id) : [...s.cookingFor, id] });
  const addAvoid = () => {
    const t = avoidText.trim();
    if (!t) return;
    savePerson({ ...me, avoid: [...new Set([...me.avoid, t])] });
    setAvoidText('');
  };
  const equipment = { ...DEFAULT_EQUIPMENT, ...s.equipment };

  return (
    <div className="screen">
      <BackHeader title="Kitchen & filters" sub={summary} />

      <section className="card">
        <h2 className="h2">Cooking for</h2>
        {people.map((p) => (
          <div key={p.id} className="row">
            <div className="thumb" style={{ width: 40, height: 40, borderRadius: 20, fontSize: 14, background: p.isMe ? 'var(--ink)' : p.memberId ? 'var(--green-soft)' : 'var(--blue-soft)', color: p.isMe ? '#fff' : p.memberId ? 'var(--green-ink)' : 'var(--blue)', fontFamily: 'Inter' }}>{p.isMe ? 'Me' : p.name.charAt(0)}</div>
            <button className="grow" style={{ border: 'none', background: 'none', textAlign: 'left', padding: 0 }} onClick={() => setEditing(p)}>
              <div style={{ fontWeight: 600 }}>{p.isMe ? `${s.account ? p.name : 'Just me'} (you)` : p.name}{p.memberId && !p.isMe ? <span className="xs muted" style={{ fontWeight: 500 }}> · in your kitchen</span> : null}</div>
              <div className="xs muted">{describe(p)}</div>
            </button>
            {p.isMe ? <span className="xs" style={{ fontWeight: 600, color: 'var(--green)' }}>Always on</span> : (
              <button className={`switch ${p.active ? 'on' : ''}`} role="switch" aria-checked={p.active} aria-label={`Include ${p.name}`}
                onClick={() => toggleCooking(p.id)} />
            )}
          </div>
        ))}
        <button className="btn" style={{ borderStyle: 'dashed' }} onClick={() => { const id = uid(); s.set({ cookingFor: [...s.cookingFor, id] }); setEditing({ id, name: '', allergies: [], avoid: [] }); }}>+ Add a guest</button>
        <div className="note">Switches are yours: turning someone on here doesn’t change the other person’s Discover. When someone is switched on, dishes with their allergens are hidden, including hidden sources like peanut oil, fish sauce and oyster sauce. Still check package labels: recipe data can’t see cross-contact or a brand that changed its ingredients.</div>
      </section>

      <section className="card">
        <div className="between"><h2 className="h2">My equipment</h2><span className="xs muted">Tap to switch</span></div>
        <div className="row wrap" style={{ gap: 8 }}>
          {Object.entries(equipment).map(([k, on]) => (
            <button key={k} className={`chip ${on ? 'on' : 'off'}`} aria-pressed={on} onClick={() => s.set({ equipment: { ...equipment, [k]: !on } })}>{k}</button>
          ))}
        </div>
        <div className="xs muted">Dishes that need anything crossed out never show up.</div>
      </section>

      <section className="card">
        <h2 className="h2">Never show me</h2>
        {me.avoid.length > 0 && (
          <div className="row wrap" style={{ gap: 8 }}>
            {me.avoid.map((a) => (
              <span key={a} className="chip avoid">{a}<button aria-label={`Remove ${a}`} onClick={() => savePerson({ ...me, avoid: me.avoid.filter((x) => x !== a) })}>×</button></span>
            ))}
          </div>
        )}
        <form className="row" onSubmit={(e) => { e.preventDefault(); addAvoid(); }}>
          <label className="field grow">Add an ingredient, diet word or cuisine
            <input className="input" value={avoidText} onChange={(e) => setAvoidText(e.target.value)} placeholder="e.g. mushrooms, pork, vegetarian" />
          </label>
          <button className="btn dark" style={{ alignSelf: 'flex-end' }}>Add</button>
        </form>
      </section>

      <section className="card">
        <h2 className="h2">Limits</h2>
        <label className="field">Max cook time: {s.settings.maxTimeMin >= 120 ? 'any' : `${s.settings.maxTimeMin} min`}
          <input type="range" min={10} max={120} step={5} value={s.settings.maxTimeMin} onChange={(e) => s.set({ settings: { ...s.settings, maxTimeMin: +e.target.value } })} />
        </label>
        <label className="field">Max cost per serving: ${s.settings.maxCostPerServing.toFixed(2)}
          <input type="range" min={1} max={10} step={0.5} value={s.settings.maxCostPerServing} onChange={(e) => s.set({ settings: { ...s.settings, maxCostPerServing: +e.target.value } })} />
        </label>
      </section>

      <PersonSheet person={editing} onClose={() => { if (editing && !s.people.some((p) => p.id === editing.id)) s.set({ cookingFor: s.cookingFor.filter((x) => x !== editing.id) }); setEditing(null); }} onSave={savePerson}
        onDelete={(id) => { s.set({ people: s.people.filter((p) => p.id !== id), cookingFor: s.cookingFor.filter((x) => x !== id) }); setEditing(null); }} />
    </div>
  );
}

function describe(p: Person) {
  const parts: string[] = [];
  if (p.allergies.length) parts.push('Allergy: ' + p.allergies.map((a) => ALLERGENS.find((x) => x.code === a)?.label).join(', '));
  else if (p.isMe) parts.push('No allergies');
  if (p.avoid.length) parts.push((p.isMe ? 'Avoids ' : 'Prefers no ') + p.avoid.join(', '));
  return parts.join(' · ') || 'No restrictions';
}

function PersonSheet({ person, onClose, onSave, onDelete }: { person: Person | null; onClose: () => void; onSave: (p: Person) => void; onDelete: (id: string) => void }) {
  const [draft, setDraft] = useState<Person | null>(person);
  const [avoid, setAvoid] = useState('');
  if (person && draft?.id !== person.id) setDraft(person);
  if (!person || !draft) return null;
  const toggle = (a: Allergen) => setDraft({ ...draft, allergies: draft.allergies.includes(a) ? draft.allergies.filter((x) => x !== a) : [...draft.allergies, a] });
  return (
    <Sheet open onClose={onClose} title={person.isMe ? 'Your allergies and preferences' : person.name ? `${person.name}’s allergies and preferences` : 'Add a guest'}>
      {!person.isMe && !person.memberId && (
        <label className="field">Name<input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Alex" autoFocus /></label>
      )}
      <div className="field">Allergies (strict: always hidden)
        <div className="row wrap" style={{ gap: 8 }}>
          {ALLERGENS.map((a) => (
            <button key={a.code} className={`chip ${draft.allergies.includes(a.code) ? 'on' : ''}`} aria-pressed={draft.allergies.includes(a.code)} onClick={() => toggle(a.code)}>{a.label}</button>
          ))}
        </div>
      </div>
      <div className="field">Preferences (ingredients, “pork”, “vegetarian”, cuisines)
        <div className="row wrap" style={{ gap: 8 }}>
          {draft.avoid.map((a) => <span key={a} className="chip avoid">{a}<button aria-label={`Remove ${a}`} onClick={() => setDraft({ ...draft, avoid: draft.avoid.filter((x) => x !== a) })}>×</button></span>)}
        </div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (avoid.trim()) { setDraft({ ...draft, avoid: [...new Set([...draft.avoid, avoid.trim()])] }); setAvoid(''); } }}>
          <input className="input grow" value={avoid} onChange={(e) => setAvoid(e.target.value)} placeholder="Add one" aria-label="Add a preference" />
          <button className="btn">Add</button>
        </form>
      </div>
      <button className="btn primary block" disabled={!person.isMe && !draft.name.trim()} onClick={() => onSave({ ...draft, name: draft.name.trim() || draft.name })}>Save</button>
      {!person.isMe && !person.memberId && person.name && (
        <button className="btn ghost danger" onClick={() => onDelete(person.id)}><Icon name="trash" size={16} /> Remove {person.name}</button>
      )}
    </Sheet>
  );
}
