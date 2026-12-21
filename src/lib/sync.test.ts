import { describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { STARTER_RECIPES } from '../data/recipes';
import { initState, migrateState, peopleView, ratingSummary, type State } from './store';
import { rowKey, SyncEngine, type DataBackend, type Row } from './sync';

/** In-memory stand-in for the database, with the same rules as the real one. */
class FakeServer {
  rows = new Map<string, Row & { household: string }>();
  subs: { household: string; fn: (r: Row) => void }[] = [];
  client(uid: string) {
    const server = this;
    const c = {
      offline: false,
      backend: {
        async fetchAll(h: string) {
          if (c.offline) throw new Error('offline');
          return [...server.rows.values()].filter((r) => r.household === h).map(({ household: _h, ...r }) => ({ ...r }));
        },
        async upsert(h: string, rows: Row[]) {
          if (c.offline) throw new Error('offline');
          for (const r of rows) {
            if (r.owner && r.owner !== uid) throw new Error('row-level security');
            const k = h + '|' + rowKey(r);
            const prev = server.rows.get(k);
            if (prev && prev.owner && prev.owner !== uid) throw new Error('row-level security');
            const saved = { ...r, owner: prev ? prev.owner : r.owner, updated_by: uid, household: h, data: structuredClone(r.data) };
            server.rows.set(k, saved);
            const { household: _h, ...out } = saved;
            for (const s of server.subs) if (s.household === h) queueMicrotask(() => s.fn(structuredClone(out)));
          }
        },
        subscribe(h: string, fn: (r: Row) => void) {
          const sub = { household: h, fn };
          server.subs.push(sub);
          return () => { server.subs = server.subs.filter((x) => x !== sub); };
        }
      } satisfies DataBackend
    };
    return c;
  }
}

const memoryKV = () => { const m = new Map<string, string>(); return { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => void m.set(k, v) }; };
const tick = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const H = 'house-1';
const RIT = 'user-ritvik', PAR = 'user-partner';
const names = (): Record<string, string> => ({ [RIT]: 'Ritvik', [PAR]: 'Cosette' });

async function phone(server: FakeServer, uid: string, setup?: (s: State) => Partial<State>) {
  const store = createStore<State>()(initState);
  store.setState({ account: { userId: uid, email: '', householdId: H, householdName: 'Home', inviteCode: 'X', displayName: names()[uid] } });
  if (setup) store.setState(setup(store.getState()));
  const client = server.client(uid);
  const engine = new SyncEngine(client.backend, store, uid, H, names, memoryKV(), { debounceMs: 5 });
  await engine.start();
  return { store, engine, client, s: () => store.getState() };
}

const adobo = STARTER_RECIPES.find((r) => r.id === 'chicken-adobo')!;

describe('two phones, one household', () => {
  it('shares the kitchen both ways', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    a.s().addToGrocery([{ key: 'egg', name: 'Eggs', amount: 12, unit: 'piece', forRecipes: ['Added'] }]);
    await tick();
    expect(b.s().grocery.map((g) => g.name)).toEqual(['Eggs']);
    b.s().toggleGrocery(b.s().grocery[0].id);
    await tick();
    expect(a.s().grocery[0].checked).toBe(true);
    b.s().moveCheckedToFridge();
    await tick();
    expect(a.s().grocery).toHaveLength(0);
    expect(a.s().inventory.find((i) => i.key === 'egg')?.amount).toBe(12);
  });

  it('keeps tracking separate but visible', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    a.s().logMeal({ date: '2026-12-14', name: 'Adobo', servings: 1, macros: { kcal: 535, p: 41, c: 62, f: 11 } });
    b.s().logMeal({ date: '2026-12-14', name: 'Oats', servings: 1, macros: { kcal: 400, p: 25, c: 60, f: 8 } });
    a.s().set({ weights: [{ date: '2026-12-14', lb: 178.4 }] });
    await tick();
    expect(a.s().meals.map((m) => m.name)).toEqual(['Adobo']);
    expect(b.s().meals.map((m) => m.name)).toEqual(['Oats']);
    expect(b.s().partners[RIT].meals.map((m) => m.name)).toEqual(['Adobo']);
    expect(b.s().partners[RIT].weights[0].lb).toBe(178.4);
    expect(b.s().partners[RIT].name).toBe('Ritvik');
    expect(a.s().partners[PAR].meals.map((m) => m.name)).toEqual(['Oats']);
  });

  it('cooking deducts the shared fridge and logs only for the cook', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    b.s().addInventory([{ key: 'chicken_thigh', name: 'Chicken thighs', amount: 700, unit: 'g' }, { key: 'garlic', name: 'Garlic', amount: 10, unit: 'piece' }]);
    await tick();
    a.s().finishCooking(adobo, { batches: 1, ateServings: 1, rating: 5, macrosPerServing: { kcal: 535, p: 41, c: 62, f: 11 } });
    await tick();
    expect(b.s().inventory.find((i) => i.key === 'chicken_thigh')).toBeUndefined();
    expect(b.s().inventory.find((i) => i.key === 'garlic')?.amount).toBe(4);
    expect(b.s().inventory.find((i) => i.leftoverOf === adobo.id)?.amount).toBe(3);
    expect(b.s().meals).toHaveLength(0);
    expect(b.s().cooked[adobo.id].count).toBe(1);
    expect(b.s().grocery.some((g) => g.key === 'chicken_thigh')).toBe(true);
  });

  it('each person rates separately and the average combines them', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    a.s().rate(adobo.id, 5);
    b.s().rate(adobo.id, 3, 'too salty');
    await tick();
    const sa = ratingSummary(a.s(), adobo.id);
    expect(sa.mine).toBe(5);
    expect(sa.others[0]).toMatchObject({ name: 'Cosette', rating: 3 });
    expect(sa.avg).toBe(4);
    expect(ratingSummary(b.s(), adobo.id).mine).toBe(3);
    expect(b.s().ratings[adobo.id].note).toBe('too salty');
  });

  it('cannot change the other person’s data even if a phone tries', async () => {
    const server = new FakeServer();
    await phone(server, RIT, () => ({ meals: [{ id: 'm1', date: '2026-12-14', name: 'Adobo', servings: 1, macros: { kcal: 535, p: 41, c: 62, f: 11 } }] }));
    const evil = server.client(PAR);
    await expect(evil.backend.upsert(H, [{ kind: 'meal', id: `${RIT}:m1`, owner: RIT, data: { name: 'hacked' }, deleted: false }])).rejects.toThrow('row-level security');
    await expect(evil.backend.upsert(H, [{ kind: 'meal', id: `${RIT}:m1`, owner: null, data: { name: 'hacked' }, deleted: false }])).rejects.toThrow('row-level security');
  });

  it('two people editing different items at once both win', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    a.s().addToGrocery([
      { key: 'egg', name: 'Eggs', amount: 12, unit: 'piece', forRecipes: ['Added'] },
      { key: 'milk', name: 'Milk', amount: 3785, unit: 'g', forRecipes: ['Added'] }
    ]);
    await tick();
    const b = await phone(server, PAR);
    const eggs = a.s().grocery.find((g) => g.key === 'egg')!.id;
    const milk = b.s().grocery.find((g) => g.key === 'milk')!.id;
    a.s().toggleGrocery(eggs);
    b.s().toggleGrocery(milk); // same moment, different item
    await tick(150);
    for (const p of [a, b]) expect(p.s().grocery.every((g) => g.checked)).toBe(true);
  });

  it('keeps edits made offline and sends them when back online', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    a.client.offline = true;
    a.s().addToGrocery([{ key: 'lime', name: 'Limes', amount: 1, unit: 'piece', forRecipes: ['Added'] }]);
    await tick();
    expect(a.s().syncStatus).toBe('offline');
    expect(a.s().grocery).toHaveLength(1); // still visible on the phone
    expect(b.s().grocery).toHaveLength(0);
    a.client.offline = false;
    await a.engine.flush();
    await tick();
    expect(b.s().grocery.map((g) => g.name)).toEqual(['Limes']);
    expect(a.s().syncStatus).toBe('synced');
  });

  it('a deletion on one phone removes it on the other', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    const b = await phone(server, PAR);
    a.s().addInventory([{ key: 'egg', name: 'Eggs', amount: 6, unit: 'piece' }]);
    await tick();
    b.s().removeInventory(b.s().inventory[0].id);
    await tick();
    expect(a.s().inventory).toHaveLength(0);
  });

  it('the first phone to join uploads its existing data; the second keeps the household’s', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT, () => ({ inventory: [{ id: 'i1', key: 'egg', name: 'Eggs', amount: 6, unit: 'piece', loc: 'fridge', addedAt: 1 }] }));
    expect(server.rows.has(`${H}|inv/i1`)).toBe(true);
    const b = await phone(server, PAR);
    expect(b.s().inventory.map((i) => i.id)).toEqual(['i1']);
    expect(a.s().inventory).toHaveLength(1);
  });

  it('a stale cache on reopen does not overwrite newer data from the other phone', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT);
    a.s().addToGrocery([{ key: 'egg', name: 'Eggs', amount: 12, unit: 'piece', forRecipes: ['Added'] }]);
    await tick();
    a.engine.stop();
    const stale = a.s(); // what's cached on phone A
    const b = await phone(server, PAR);
    b.s().removeGrocery(b.s().grocery[0].id); // partner bought them while A was closed
    await tick();
    // phone A reopens with its old cache
    const store = createStore<State>()(initState);
    store.setState({ ...stale });
    const kv = memoryKV();
    kv.set(`mise-synced:${H}:${RIT}`, '1');
    const engine = new SyncEngine(server.client(RIT).backend, store, RIT, H, names, kv, { debounceMs: 5 });
    await engine.start();
    await tick();
    expect(store.getState().grocery).toHaveLength(0);
    expect(b.s().grocery).toHaveLength(0);
  });

  it('cooking-for is per person and your own profile always counts', async () => {
    const server = new FakeServer();
    const a = await phone(server, RIT, () => ({ people: [{ id: RIT, name: 'Ritvik', allergies: [], avoid: [], memberId: RIT }, { id: 'alex', name: 'Alex', allergies: ['peanut'], avoid: [] }], cookingFor: ['alex'] }));
    const b = await phone(server, PAR);
    await tick();
    expect(peopleView(a.s()).find((p) => p.id === 'alex')?.active).toBe(true);
    expect(peopleView(b.s()).find((p) => p.id === 'alex')?.active).toBe(false);
    expect(peopleView(a.s()).find((p) => p.id === RIT)).toMatchObject({ isMe: true, active: true });
    expect(peopleView(b.s()).find((p) => p.id === RIT)).toMatchObject({ isMe: false });
  });
});

describe('upgrading data from the single-user version', () => {
  it('moves ratings out of cooked and keeps who was switched on', () => {
    const v1 = {
      cooked: { 'chicken-adobo': { count: 2, rating: 4, note: 'more garlic', last: 5 } },
      people: [{ id: 'me', name: 'Me', allergies: [], avoid: ['olives'], active: true, isMe: true }, { id: 'a', name: 'Alex', allergies: ['peanut'], avoid: [], active: true }],
      prices: [{ key: 'egg', name: 'Eggs', store: 'Aldi', unitPrice: 0.2, paid: 2.4, date: 1 }]
    };
    const v2 = migrateState(v1, 1) as unknown as State;
    expect(v2.cooked['chicken-adobo']).toEqual({ count: 2, last: 5 });
    expect(v2.ratings['chicken-adobo']).toMatchObject({ rating: 4, note: 'more garlic' });
    expect(v2.people[0]).toMatchObject({ id: 'me', memberId: 'local', avoid: ['olives'] });
    expect(v2.cookingFor).toEqual(['a']);
    expect(v2.prices[0].id).toBeTruthy();
  });
});

it('row keys are stable', () => expect(rowKey({ kind: 'inv', id: 'x' })).toBe('inv/x'));
