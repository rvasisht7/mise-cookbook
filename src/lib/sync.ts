import type { ActivityLog, GroceryItem, Goals, HealthDay, InventoryItem, MealLog, PartnerData, Person, PricePoint, Rating, Recipe, SavedFood } from '../types';
import type { State } from './store';

/** One stored thing. owner null = shared with the household; otherwise belongs to that user. */
export interface Row {
  kind: string;
  id: string;
  owner: string | null;
  data: unknown;
  deleted: boolean;
  updated_at?: string;
  updated_by?: string | null;
}

export const rowKey = (r: { kind: string; id: string }) => `${r.kind}/${r.id}`;

/** The settings both of you share (the rest of Settings stays on each phone). */
const HOUSEHOLD_SETTINGS = ['stores', 'homeStore', 'weeklyBudget', 'maxTimeMin', 'maxCostPerServing', 'model'] as const;

type Synced = Pick<State,
  'people' | 'equipment' | 'cooked' | 'myRecipes' | 'inventory' | 'grocery' | 'prices' | 'lastFridgeUpdate' | 'settings' |
  'goals' | 'taste' | 'swipes' | 'saved' | 'ratings' | 'cookingFor' | 'cuisines' | 'meals' | 'weights' | 'steps' | 'activities' | 'foods' | 'health'>;

interface Profile { goals: Goals; taste: State['taste']; swipes: State['swipes']; saved: string[]; cookingFor: string[]; cuisines: string[]; steps: Record<string, number> }

/** Everything this user is allowed to write, as rows. */
export function toRows(s: Synced, uid: string): Row[] {
  const shared = (kind: string, id: string, data: unknown): Row => ({ kind, id, owner: null, data, deleted: false });
  const mine = (kind: string, id: string, data: unknown): Row => ({ kind, id: `${uid}:${id}`, owner: uid, data, deleted: false });
  const rows: Row[] = [];
  for (const i of s.inventory) rows.push(shared('inv', i.id, i));
  for (const g of s.grocery) rows.push(shared('grocery', g.id, g));
  for (const p of s.prices) rows.push(shared('price', p.id, p));
  for (const r of s.myRecipes) rows.push(shared('recipe', r.id, r));
  for (const p of s.people) {
    const { isMe: _i, active: _a, ...clean } = p;
    rows.push(shared('person', p.id, clean));
  }
  for (const [id, c] of Object.entries(s.cooked)) rows.push(shared('cooked', id, c));
  rows.push(shared('doc', 'equipment', s.equipment));
  rows.push(shared('doc', 'settings', Object.fromEntries(HOUSEHOLD_SETTINGS.map((k) => [k, s.settings[k]]))));
  if (s.lastFridgeUpdate) rows.push(shared('doc', 'fridge', s.lastFridgeUpdate));

  for (const m of s.meals) rows.push(mine('meal', m.id, m));
  for (const w of s.weights) rows.push(mine('weight', w.date, w));
  for (const a of s.activities) rows.push(mine('activity', a.id, a));
  for (const f of s.foods ?? []) rows.push(mine('food', f.id, f));
  for (const h of Object.values(s.health ?? {})) rows.push(mine('health', h.date, h));
  for (const [id, r] of Object.entries(s.ratings)) rows.push(mine('rating', id, { ...r, recipeId: id }));
  const profile: Profile = { goals: s.goals, taste: s.taste, swipes: s.swipes, saved: s.saved, cookingFor: s.cookingFor, cuisines: s.cuisines, steps: s.steps };
  rows.push(mine('doc', 'profile', profile));
  return rows;
}

/** Builds app state from rows. Your own personal rows fill your data; others' fill `partners`. */
export function fromRows(rows: Iterable<Row>, uid: string, names: Record<string, string>, base: Synced): Partial<State> {
  const inventory: InventoryItem[] = [], grocery: GroceryItem[] = [], prices: PricePoint[] = [], myRecipes: Recipe[] = [], people: Person[] = [];
  const cooked: State['cooked'] = {};
  let equipment = base.equipment, settings = base.settings, lastFridgeUpdate = base.lastFridgeUpdate;
  const meals: MealLog[] = [], weights: { date: string; lb: number }[] = [], activities: ActivityLog[] = [], foods: SavedFood[] = [];
  const ratings: Record<string, Rating> = {};
  const health: Record<string, HealthDay> = {};
  let profile: Profile | undefined;
  const partners: Record<string, PartnerData> = {};
  const partner = (id: string) => (partners[id] ??= { name: names[id] ?? 'Partner', meals: [], weights: [], activities: [], ratings: {}, steps: {}, saved: [], health: {} });

  for (const r of rows) {
    if (r.deleted || r.data == null) continue;
    const d = r.data as never;
    if (r.owner === null) {
      switch (r.kind) {
        case 'inv': inventory.push(d); break;
        case 'grocery': grocery.push(d); break;
        case 'price': prices.push(d); break;
        case 'recipe': myRecipes.push(d); break;
        case 'person': people.push(d); break;
        case 'cooked': cooked[r.id] = d; break;
        case 'doc':
          if (r.id === 'equipment') equipment = d;
          else if (r.id === 'settings') settings = { ...base.settings, ...(d as object) };
          else if (r.id === 'fridge') lastFridgeUpdate = d;
      }
    } else if (r.owner === uid) {
      switch (r.kind) {
        case 'meal': meals.push(d); break;
        case 'weight': weights.push(d); break;
        case 'activity': activities.push(d); break;
        case 'food': foods.push(d); break;
        case 'health': { const h = d as HealthDay; health[h.date] = h; break; }
        case 'rating': { const { recipeId, ...rest } = d as Rating & { recipeId: string }; ratings[recipeId] = rest; break; }
        case 'doc': if (r.id.endsWith(':profile')) profile = d;
      }
    } else {
      const p = partner(r.owner);
      switch (r.kind) {
        case 'meal': p.meals.push(d); break;
        case 'weight': p.weights.push(d); break;
        case 'activity': p.activities.push(d); break;
        case 'health': { const h = d as HealthDay; (p.health ??= {})[h.date] = h; break; }
        case 'rating': { const { recipeId, ...rest } = d as Rating & { recipeId: string }; p.ratings[recipeId] = rest; break; }
        case 'doc': if (r.id.endsWith(':profile')) { const pr = d as Profile; p.goals = pr.goals; p.steps = pr.steps ?? {}; p.saved = pr.saved ?? []; }
      }
    }
  }
  // members with no rows yet still show up
  for (const [id, name] of Object.entries(names)) if (id !== uid) partner(id).name = name;

  const byAdded = (a: { addedAt?: number; id: string }, b: { addedAt?: number; id: string }) => (a.addedAt ?? 0) - (b.addedAt ?? 0) || a.id.localeCompare(b.id);
  return {
    inventory: inventory.sort(byAdded),
    grocery: grocery.sort(byAdded),
    prices: prices.sort((a, b) => a.date - b.date),
    myRecipes: myRecipes.sort((a, b) => a.name.localeCompare(b.name)),
    people: people.sort((a, b) => Number(!!b.memberId) - Number(!!a.memberId) || a.name.localeCompare(b.name)),
    cooked, equipment, settings, lastFridgeUpdate,
    meals: meals.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    weights: weights.sort((a, b) => a.date.localeCompare(b.date)),
    activities, ratings,
    foods: foods.sort((a, b) => b.lastUsed - a.lastUsed),
    health,
    ...(profile ? { goals: profile.goals ?? base.goals, taste: profile.taste ?? {}, swipes: profile.swipes ?? {}, saved: profile.saved ?? [], cookingFor: profile.cookingFor ?? [], cuisines: profile.cuisines ?? [], steps: profile.steps ?? {} } : {}),
    partners
  };
}

// ---------------------------------------------------------------------------
// Sync engine
// ---------------------------------------------------------------------------

export interface DataBackend {
  fetchAll(householdId: string): Promise<Row[]>;
  upsert(householdId: string, rows: Row[]): Promise<void>;
  /** Calls onRow for every change; onReconnect after the live connection drops and comes back. */
  subscribe(householdId: string, onRow: (row: Row) => void, onReconnect: () => void): () => void;
}

export interface KeyValue { get(key: string): string | null; set(key: string, value: string): void }

interface StoreLike {
  getState(): State;
  setState(patch: Partial<State>): void;
  subscribe(fn: (s: State, prev: State) => void): () => void;
}

const sameRow = (a: Row | undefined, b: Row) => !!a && a.deleted === b.deleted && JSON.stringify(a.data) === JSON.stringify(b.data);

/**
 * Keeps the local store and the household's rows in step.
 * - Every local edit becomes a row change (per item, so two people editing different things never clash).
 * - Edits wait in a saved queue until the server confirms them, so nothing is lost offline.
 * - Remote changes are applied unless this device has an unsent edit to the same item.
 */
export class SyncEngine {
  private mirror = new Map<string, Row>();
  private pending = new Map<string, Row>();
  private lastLocal = new Map<string, string>();
  private applying = false;
  private unsubs: (() => void)[] = [];
  private diffTimer: ReturnType<typeof setTimeout> | undefined;
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private flushing = false;
  private retryMs = 1000;
  private stopped = false;

  constructor(
    private backend: DataBackend,
    private store: StoreLike,
    private uid: string,
    private householdId: string,
    private names: () => Record<string, string>,
    private storage: KeyValue,
    private opts: { debounceMs?: number } = {}
  ) {}

  private get pendingKey() { return `mise-pending:${this.householdId}:${this.uid}`; }
  private get syncedKey() { return `mise-synced:${this.householdId}:${this.uid}`; }

  async start() {
    this.store.setState({ syncStatus: 'connecting' });
    const remote = await this.backend.fetchAll(this.householdId);
    for (const r of remote) this.mirror.set(rowKey(r), r);

    // edits saved while offline in an earlier session
    for (const r of JSON.parse(this.storage.get(this.pendingKey) ?? '[]') as Row[]) this.queue(r, false);

    // first time this device joins: upload what's already on the phone
    if (!this.storage.get(this.syncedKey)) {
      for (const r of toRows(this.store.getState(), this.uid)) {
        const k = rowKey(r);
        const existing = this.mirror.get(k);
        if (!existing || existing.deleted) this.queue(r, false);
      }
      this.storage.set(this.syncedKey, '1');
    }
    this.persistPending();
    // what's on the phone now is the baseline: only edits made from here on are uploaded
    for (const r of toRows(this.store.getState(), this.uid)) this.lastLocal.set(rowKey(r), JSON.stringify(r.data));
    this.rebuild();

    this.unsubs.push(this.backend.subscribe(this.householdId, (r) => this.onRemote(r), () => this.resync()));
    this.unsubs.push(this.store.subscribe(() => { if (!this.applying) this.scheduleDiff(); }));
    await this.flush();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.diffTimer);
    clearTimeout(this.flushTimer);
    this.unsubs.forEach((u) => u());
  }

  /** Pull everything again (after the phone wakes up or reconnects). */
  async resync() {
    try {
      this.diffNow();
      const remote = await this.backend.fetchAll(this.householdId);
      const seen = new Set<string>();
      for (const r of remote) {
        const k = rowKey(r);
        seen.add(k);
        if (!this.pending.has(k)) this.mirror.set(k, r);
      }
      this.rebuild();
      await this.flush();
    } catch {
      this.store.setState({ syncStatus: 'offline' });
    }
  }

  /** Sends anything waiting. Safe to call any time. */
  async flush(): Promise<void> {
    if (this.flushing || this.stopped) return;
    if (!this.pending.size) { this.store.setState({ syncStatus: 'synced' }); return; }
    this.flushing = true;
    const batch = [...this.pending.values()];
    this.store.setState({ syncStatus: 'saving' });
    try {
      for (let i = 0; i < batch.length; i += 200) await this.backend.upsert(this.householdId, batch.slice(i, i + 200));
      for (const r of batch) { const k = rowKey(r); if (this.pending.get(k) === r) this.pending.delete(k); }
      this.persistPending();
      this.retryMs = 1000;
      this.store.setState({ syncStatus: this.pending.size ? 'saving' : 'synced' });
    } catch {
      this.store.setState({ syncStatus: 'offline' });
      clearTimeout(this.flushTimer);
      this.flushTimer = setTimeout(() => this.flush(), this.retryMs);
      this.retryMs = Math.min(this.retryMs * 2, 30_000);
    } finally {
      this.flushing = false;
    }
    if (this.pending.size && this.retryMs === 1000) await this.flush();
  }

  private queue(r: Row, schedule = true) {
    const k = rowKey(r);
    this.pending.set(k, r);
    this.mirror.set(k, r);
    if (schedule) { this.persistPending(); clearTimeout(this.flushTimer); this.flushTimer = setTimeout(() => this.flush(), 10); }
  }

  private persistPending() {
    this.storage.set(this.pendingKey, JSON.stringify([...this.pending.values()]));
  }

  private scheduleDiff() {
    clearTimeout(this.diffTimer);
    this.diffTimer = setTimeout(() => this.diffNow(), this.opts.debounceMs ?? 300);
  }

  /** Compares the store with what was last synced and queues the differences. */
  diffNow() {
    clearTimeout(this.diffTimer);
    const now = new Map<string, Row>();
    for (const r of toRows(this.store.getState(), this.uid)) now.set(rowKey(r), r);
    for (const [k, r] of now) {
      const json = JSON.stringify(r.data);
      if (this.lastLocal.get(k) !== json) { this.queue(r); this.lastLocal.set(k, json); }
    }
    for (const k of [...this.lastLocal.keys()]) {
      if (now.has(k)) continue;
      const prev = this.mirror.get(k);
      const [kind, ...rest] = k.split('/');
      this.queue({ kind, id: rest.join('/'), owner: prev?.owner ?? null, data: null, deleted: true });
      this.lastLocal.delete(k);
    }
  }

  private onRemote(r: Row) {
    const k = rowKey(r);
    if (this.pending.has(k)) return; // our newer edit will win
    if (sameRow(this.mirror.get(k), r)) return; // echo of our own write
    this.mirror.set(k, r);
    this.rebuild();
  }

  private rebuild() {
    this.diffNow(); // never drop a local edit that hasn't been diffed yet
    const patch = fromRows(this.mirror.values(), this.uid, this.names(), this.store.getState());
    this.applying = true;
    try { this.store.setState(patch); } finally { this.applying = false; }
    this.lastLocal.clear();
    for (const r of toRows(this.store.getState(), this.uid)) this.lastLocal.set(rowKey(r), JSON.stringify(r.data));
  }
}
