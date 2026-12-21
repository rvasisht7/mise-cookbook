import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AiSetupNote, BackHeader, Icon, PhotoButton } from '../components/ui';
import { INGREDIENTS, formatAmount } from '../data/ingredients';
import { aiReady, checkGroceries, scanReceipt, snapFridge, type FridgeSnap, type GroceryCheck, type ReceiptScan } from '../lib/claude';
import { money, norm, uid } from '../lib/core';
import { useStore } from '../lib/store';

type Mode = 'groceries' | 'fridge' | 'receipt';
const TITLES: Record<Mode, { title: string; hint: string; button: string }> = {
  groceries: { title: 'Grocery check', hint: 'Take a photo of your cart, bags or counter. It checks it against your list.', button: 'Photo of my groceries' },
  fridge: { title: 'Snap my fridge', hint: 'Open the fridge or pantry and take a photo. It updates what you have.', button: 'Photo of my fridge' },
  receipt: { title: 'Scan a receipt', hint: 'Flatten the receipt and take a photo. It saves the real prices you paid and adds the food to your kitchen.', button: 'Photo of my receipt' }
};

export default function Scan() {
  const { mode = 'groceries' } = useParams() as { mode: Mode };
  const t = TITLES[mode] ?? TITLES.groceries;
  const [photo, setPhoto] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<GroceryCheck | FridgeSnap | ReceiptScan | null>(null);
  const s = useStore();
  const list = s.grocery.filter((g) => !g.checked);

  const run = async (b64: string, url: string) => {
    setPhoto(url); setLoading(true); setError(''); setResult(null);
    try {
      if (mode === 'groceries') setResult(await checkGroceries(b64, list.map((g) => g.name)));
      else if (mode === 'fridge') setResult(await snapFridge(b64, s.inventory.filter((x) => !x.leftoverOf).map((x) => x.name)));
      else setResult(await scanReceipt(b64, s.settings.stores));
    } catch (e) { setError((e as Error).message); }
    setLoading(false);
  };

  return (
    <div className="screen no-tabs">
      <BackHeader title={t.title} />
      {!aiReady() && <AiSetupNote />}
      {mode === 'groceries' && list.length === 0 && <div className="banner amber small">Your grocery list is empty, so there’s nothing to check against. Add items in the Grocery tab first.</div>}

      {photo ? <img src={photo} alt="Your photo" className="photo-preview" /> : <div className="small muted">{t.hint}</div>}
      {loading && <div className="card row"><span className="spinner dark" /> <span className="small">Looking at your photo…</span></div>}
      {error && <div className="banner red small">{error}</div>}

      {result && mode === 'groceries' && <GroceryResult r={result as GroceryCheck} />}
      {result && mode === 'fridge' && <FridgeResult r={result as FridgeSnap} />}
      {result && mode === 'receipt' && <ReceiptResult r={result as ReceiptScan} />}

      {!result && aiReady() && (mode !== 'groceries' || list.length > 0) && (
        <div className="bottom-bar"><PhotoButton className="btn primary" disabled={loading} onPhoto={run} label={<><Icon name="camera" size={18} /> {photo ? 'Retake' : t.button}</>} /></div>
      )}
    </div>
  );
}

function GroceryResult({ r }: { r: GroceryCheck }) {
  const s = useStore();
  const nav = useNavigate();
  const list = s.grocery.filter((g) => !g.checked);
  const isFound = (name: string) => r.found.some((f) => norm(f.name) === norm(name));
  const [haveAnyway, setHaveAnyway] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>(r.extras.filter((e) => e.key).map((e) => e.name));
  const gotCount = list.filter((g) => isFound(g.name) || haveAnyway.includes(g.id)).length;

  const putAway = () => {
    for (const g of list) if (isFound(g.name) || haveAnyway.includes(g.id)) s.toggleGrocery(g.id);
    s.moveCheckedToFridge();
    const add = r.extras.filter((e) => extras.includes(e.name)).map((e) => {
      const info = e.key ? INGREDIENTS[e.key] : undefined;
      return { key: info?.key, name: info?.name ?? e.name, amount: info?.unit === 'g' ? 450 : 1, unit: info?.unit ?? ('piece' as const) };
    });
    if (add.length) s.addInventory(add);
    nav('/fridge');
  };

  return (
    <>
      <div className="card">
        <div className="display" style={{ fontSize: 22 }}>{gotCount === list.length ? 'Yup, you got everything' : `Got ${gotCount} of ${list.length} on your list`}</div>
        {list.map((g) => {
          const found = r.found.find((f) => norm(f.name) === norm(g.name));
          const ok = !!found || haveAnyway.includes(g.id);
          return (
            <div key={g.id} className="row small">
              <span className="thumb" style={{ width: 22, height: 22, borderRadius: 11, fontFamily: 'Inter', fontSize: 13, background: ok ? 'var(--green)' : 'var(--red)' }}>{ok ? '✓' : '!'}</span>
              <span className="grow" style={{ fontWeight: 500 }}>{g.name.replace(/\s*\(.*\)$/, '')}</span>
              <span className="xs muted2" style={{ fontWeight: 600 }}>{found?.amountGuess ?? (ok ? 'You said you have it' : 'Not seen')}</span>
            </div>
          );
        })}
      </div>
      {list.filter((g) => !isFound(g.name) && !haveAnyway.includes(g.id)).map((g) => (
        <div key={g.id} className="banner amber">
          <b className="small">Missing: {g.name.replace(/\s*\(.*\)$/, '').toLowerCase()}</b>
          <span className="small muted2">{g.forRecipes.length && !['Added', 'Restock'].includes(g.forRecipes[0]) ? `It’s for ${g.forRecipes.join(' and ')}. ` : ''}Still at the store?</span>
          <div className="row">
            <button className="btn sm dark">Keep on list</button>
            <button className="btn sm" onClick={() => setHaveAnyway([...haveAnyway, g.id])}>I have it</button>
          </div>
        </div>
      ))}
      {r.extras.length > 0 && (
        <div className="card">
          <h2 className="h2">Also spotted, not on your list</h2>
          {r.extras.map((e) => (
            <label key={e.name} className="row small">
              <input type="checkbox" checked={extras.includes(e.name)} onChange={() => setExtras(extras.includes(e.name) ? extras.filter((x) => x !== e.name) : [...extras, e.name])} />
              <span className="grow">{e.name}</span><span className="xs muted">add to kitchen</span>
            </label>
          ))}
        </div>
      )}
      <div className="xs muted">Amounts are guesses from the photo. You can fix any of them in the Fridge tab.</div>
      <div className="bottom-bar"><button className="btn primary" onClick={putAway}>Put {gotCount + extras.length} item{gotCount + extras.length === 1 ? '' : 's'} in my kitchen</button></div>
    </>
  );
}

function FridgeResult({ r }: { r: FridgeSnap }) {
  const s = useStore();
  const nav = useNavigate();
  const [keep, setKeep] = useState<number[]>(r.seen.map((_, i) => i));
  const [remove, setRemove] = useState<string[]>([]);
  const tracked = s.inventory.filter((x) => !x.leftoverOf);
  const gone = tracked.filter((x) => r.notSeen.some((n) => norm(n) === norm(x.name)));

  const apply = () => {
    const now = Date.now();
    for (const [i, it] of r.seen.entries()) {
      if (!keep.includes(i)) continue;
      const info = it.key ? INGREDIENTS[it.key] : undefined;
      const ex = tracked.find((x) => (info ? x.key === info.key : norm(x.name) === norm(it.name)));
      const unit = info?.unit ?? it.unit;
      if (ex) s.updateInventory(ex.id, { amount: it.amount });
      else s.addInventory([{ key: info?.key, name: info?.name ?? it.name, amount: it.amount, unit }]);
    }
    for (const id of remove) s.removeInventory(id);
    s.set({ lastFridgeUpdate: { at: now, note: 'from a photo' } });
    nav('/fridge');
  };

  return (
    <>
      <div className="card">
        <h2 className="h2">What I can see</h2>
        {r.seen.length === 0 && <div className="small muted">I couldn’t make out any food. Try more light or a closer photo.</div>}
        {r.seen.map((it, i) => {
          const info = it.key ? INGREDIENTS[it.key] : undefined;
          const ex = tracked.find((x) => (info ? x.key === info.key : norm(x.name) === norm(it.name)));
          return (
            <label key={i} className="row small">
              <input type="checkbox" checked={keep.includes(i)} onChange={() => setKeep(keep.includes(i) ? keep.filter((x) => x !== i) : [...keep, i])} />
              <span className="grow">{info?.name.replace(/\s*\(.*\)$/, '') ?? it.name}</span>
              <span className="xs muted2">{ex ? `${formatAmount(ex.key, ex.amount, ex.unit)} → ` : 'new · '}{formatAmount(info?.key, it.amount, info?.unit ?? it.unit)}</span>
            </label>
          );
        })}
      </div>
      {gone.length > 0 && (
        <div className="card">
          <h2 className="h2">Tracked but not seen</h2>
          <div className="xs muted">They might just be hidden. Tick anything you’ve actually used up.</div>
          {gone.map((g) => (
            <label key={g.id} className="row small">
              <input type="checkbox" checked={remove.includes(g.id)} onChange={() => setRemove(remove.includes(g.id) ? remove.filter((x) => x !== g.id) : [...remove, g.id])} />
              <span className="grow">{g.name.replace(/\s*\(.*\)$/, '')}</span><span className="xs muted">remove</span>
            </label>
          ))}
        </div>
      )}
      <div className="bottom-bar"><button className="btn primary" onClick={apply}>Update my fridge</button></div>
    </>
  );
}

function ReceiptResult({ r }: { r: ReceiptScan }) {
  const s = useStore();
  const nav = useNavigate();
  const [store, setStore] = useState(s.settings.stores.find((x) => norm(x) === norm(r.store ?? '')) ?? r.store ?? s.settings.homeStore);
  const [keep, setKeep] = useState<number[]>(r.items.map((_, i) => i));
  const [addToKitchen, setAddToKitchen] = useState(true);
  const total = r.items.filter((_, i) => keep.includes(i)).reduce((a, i) => a + i.paid, 0);

  const save = () => {
    const now = Date.now();
    const items = r.items.filter((_, i) => keep.includes(i));
    const points = items.map((it) => ({ id: uid(), key: it.key, name: it.key ? INGREDIENTS[it.key].name : it.name, store, paid: it.paid, date: now, unitPrice: it.unit === 'g' ? it.paid / (it.amount / 100) : it.paid / it.amount }));
    const stores = s.settings.stores.includes(store) ? s.settings.stores : [...s.settings.stores, store];
    s.set({ prices: [...s.prices, ...points], settings: { ...s.settings, stores } });
    if (addToKitchen) {
      s.addInventory(items.map((it) => ({ key: it.key, name: it.key ? INGREDIENTS[it.key].name : it.name, amount: it.amount, unit: it.unit })));
      // tick off matching grocery items
      const keys = new Set(items.map((i) => i.key).filter(Boolean));
      s.set({ grocery: useStore.getState().grocery.filter((g) => !(g.key && keys.has(g.key))), lastFridgeUpdate: { at: now, note: `from a ${store} receipt` } });
    }
    nav('/grocery');
  };

  return (
    <>
      <div className="card">
        <label className="field">Store
          <input className="input" list="stores" value={store} onChange={(e) => setStore(e.target.value)} />
          <datalist id="stores">{s.settings.stores.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        {r.items.map((it, i) => (
          <label key={i} className="row small">
            <input type="checkbox" checked={keep.includes(i)} onChange={() => setKeep(keep.includes(i) ? keep.filter((x) => x !== i) : [...keep, i])} />
            <span className="grow">{it.key ? INGREDIENTS[it.key].name.replace(/\s*\(.*\)$/, '') : it.name}<span className="xs muted"> · {formatAmount(it.key, it.amount, it.unit)}</span></span>
            <b>{money(it.paid)}</b>
          </label>
        ))}
        <div className="between small"><span className="muted">{keep.length} items</span><b>{money(total)}</b></div>
      </div>
      <label className="row small card" style={{ flexDirection: 'row' }}>
        <input type="checkbox" checked={addToKitchen} onChange={() => setAddToKitchen(!addToKitchen)} />
        <span className="grow">Also add these to my kitchen and tick them off the grocery list</span>
      </label>
      <div className="xs muted">Check the prices against the receipt. Untick anything that isn’t food.</div>
      <div className="bottom-bar"><button className="btn primary" onClick={save}>Save {keep.length} prices</button></div>
    </>
  );
}
