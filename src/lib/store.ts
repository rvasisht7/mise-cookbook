import { create, type StateCreator } from 'zustand';
import { persist } from 'zustand/middleware';
import { buyAmount, INGREDIENTS } from '../data/ingredients';
import { STARTER_RECIPES } from '../data/recipes';
import type {
  Account, ActivityLog, Course, GroceryItem, Goals, InventoryItem, Location, MealLog, Member, PartnerData, Person, PricePoint,
  Rating, Recipe, SavedFood, Settings, SortMode, SyncStatus, HealthDay } from '../types';
import { DAY, deductRecipe, learn, mergeGrocery, shoppingFor, todayStr, uid, type TasteWeights } from './core';
import { slotFor } from './food';

export const DEFAULT_EQUIPMENT: Record<string, boolean> = {
  Stovetop: true, Oven: true, Microwave: true, Blender: true, 'Air fryer': true, 'Rice cooker': true,
  Grill: false, 'Instant Pot': false, 'Slow cooker': false, 'Stand mixer': false
};

export interface NewItem { key?: string; name: string; amount: number; unit: 'g' | 'piece'; loc?: Location; expiresAt?: number }
export interface CookedInfo { count: number; last: number }

export interface State {
  // ----- local to this device -----
  settings: Settings;
  mode: SortMode;
  course: Course | 'All';
  account: Account | null;
  members: Member[];
  syncStatus: SyncStatus;
  /** read-only view of other household members */
  partners: Record<string, PartnerData>;

  // ----- shared with the household -----
  people: Person[];
  equipment: Record<string, boolean>;
  cooked: Record<string, CookedInfo>;
  myRecipes: Recipe[];
  inventory: InventoryItem[];
  grocery: GroceryItem[];
  prices: PricePoint[];
  lastFridgeUpdate?: { at: number; note: string };

  // ----- personal -----
  goals: Goals;
  taste: TasteWeights;
  swipes: Record<string, { liked: boolean; at: number }>;
  saved: string[];
  ratings: Record<string, Rating>;
  cookingFor: string[];
  cuisines: string[];
  meals: MealLog[];
  weights: { date: string; lb: number }[];
  steps: Record<string, number>;
  activities: ActivityLog[];
  foods: SavedFood[];
  health: Record<string, HealthDay>;

  // ----- actions -----
  set: (patch: Partial<State>) => void;
  swipe: (r: Recipe, liked: boolean) => void;
  toggleSaved: (id: string) => void;
  rate: (id: string, rating: number | undefined, note?: string) => void;
  addInventory: (items: NewItem[]) => void;
  updateInventory: (id: string, patch: Partial<InventoryItem>) => void;
  removeInventory: (id: string) => void;
  finishCooking: (r: Recipe, opts: { batches: number; ateServings: number; rating?: number; note?: string; macrosPerServing: { kcal: number; p: number; c: number; f: number } }) => { ranOut: string[]; used: ReturnType<typeof deductRecipe>['used']; leftovers: number };
  addToGrocery: (items: Omit<GroceryItem, 'id' | 'checked'>[]) => void;
  planRecipe: (r: Recipe) => number;
  toggleGrocery: (id: string) => void;
  removeGrocery: (id: string) => void;
  moveCheckedToFridge: () => number;
  logMeal: (m: Omit<MealLog, 'id'>) => void;
  /** Adds or updates a saved food (matched by barcode, else by name) and counts a use. */
  saveFood: (f: SavedFood) => SavedFood;
  removeFood: (id: string) => void;
  removeMeal: (id: string) => void;
  eatLeftover: (id: string) => void;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: '',
  model: 'claude-sonnet-5-5',
  proxyUrl: '',
  proxyToken: '',
  stores: ['Fry’s', 'Walmart', 'Aldi'],
  homeStore: 'Fry’s',
  weeklyBudget: 60,
  maxTimeMin: 90,
  maxCostPerServing: 6
};

/** The id that marks "me" in people profiles: the account id when signed in, 'local' otherwise. */
export const myMemberId = (s: Pick<State, 'account'>) => s.account?.userId ?? 'local';

/** People with isMe/active worked out for this device. Your own profile always counts. */
export function peopleView(s: Pick<State, 'people' | 'cookingFor' | 'account'>): Person[] {
  const me = myMemberId(s);
  return s.people
    .map((p) => {
      const isMe = p.memberId === me;
      return { ...p, isMe, active: isMe || s.cookingFor.includes(p.id) };
    })
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || Number(!!b.memberId) - Number(!!a.memberId));
}

export function expiryFor(key: string | undefined, loc: Location, now = Date.now()): number | undefined {
  const info = key ? INGREDIENTS[key] : undefined;
  if (!info) return loc === 'fridge' ? now + 5 * DAY : undefined;
  if (info.staple) return undefined;
  const days = loc === 'freezer' && info.loc !== 'freezer' ? 90 : info.shelfDays;
  return days >= 365 ? undefined : now + days * DAY;
}

const ACTION_KEYS = ['set', 'swipe', 'toggleSaved', 'rate', 'addInventory', 'updateInventory', 'removeInventory', 'finishCooking', 'addToGrocery', 'planRecipe', 'toggleGrocery', 'removeGrocery', 'moveCheckedToFridge', 'logMeal', 'saveFood', 'removeFood', 'removeMeal', 'eatLeftover'];

/** The whole app state and its actions. Used by the app's store and by tests that simulate two phones. */
export const initState: StateCreator<State> = (set, get) => ({
      settings: DEFAULT_SETTINGS,
      mode: 'best',
      course: 'All',
      account: null,
      members: [],
      syncStatus: 'local',
      partners: {},

      people: [{ id: 'me', name: 'Me', allergies: [], avoid: [], memberId: 'local' }],
      equipment: DEFAULT_EQUIPMENT,
      cooked: {},
      myRecipes: [],
      inventory: [],
      grocery: [],
      prices: [],

      goals: { kcal: 2200, p: 160, c: 220, f: 70, steps: 10000 },
      taste: {},
      swipes: {},
      saved: [],
      ratings: {},
      cookingFor: [],
      cuisines: [],
      meals: [],
      weights: [],
      steps: {},
      activities: [],
      foods: [],
      health: {},

      set: (patch) => set(patch),

      swipe: (r, liked) =>
        set((s) => ({
          swipes: { ...s.swipes, [r.id]: { liked, at: Date.now() } },
          taste: learn(s.taste, r, liked ? 1 : -0.5),
          saved: liked && !s.saved.includes(r.id) ? [r.id, ...s.saved] : s.saved
        })),

      toggleSaved: (id) => set((s) => ({ saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [id, ...s.saved] })),

      rate: (id, rating, note) =>
        set((s) => {
          const prev = s.ratings[id];
          const r = findRecipe(id);
          const taste = r && rating && rating !== prev?.rating ? learn(s.taste, r, (rating - 3) * 0.8 - (prev?.rating ? (prev.rating - 3) * 0.8 : 0)) : s.taste;
          return { ratings: { ...s.ratings, [id]: { rating: rating ?? prev?.rating, note: note ?? prev?.note, at: Date.now() } }, taste };
        }),

      addInventory: (items) =>
        set((s) => {
          const now = Date.now();
          const added: InventoryItem[] = items.map((it) => {
            const loc = it.loc ?? (it.key ? INGREDIENTS[it.key]?.loc : undefined) ?? 'fridge';
            return { ...it, id: uid(), addedAt: now, loc, expiresAt: it.expiresAt ?? expiryFor(it.key, loc, now) };
          });
          const next = s.inventory.map((x) => ({ ...x }));
          for (const a of added) {
            const ex = a.key ? next.find((x) => x.key === a.key && x.loc === a.loc && !x.leftoverOf) : undefined;
            if (ex) { ex.amount += a.amount; ex.expiresAt = a.expiresAt ?? ex.expiresAt; } else next.push(a);
          }
          return { inventory: next };
        }),

      updateInventory: (id, patch) => set((s) => ({ inventory: s.inventory.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      removeInventory: (id) => set((s) => ({ inventory: s.inventory.filter((x) => x.id !== id) })),

      finishCooking: (r, { batches, ateServings, rating, note, macrosPerServing }) => {
        const s = get();
        const { inventory, ranOut, used } = deductRecipe(s.inventory, r, batches);
        const made = r.servings * batches;
        const leftovers = Math.max(0, Math.round((made - ateServings) * 10) / 10);
        const now = Date.now();
        const inv = [...inventory];
        if (leftovers > 0) {
          inv.push({ id: uid(), name: `Leftover ${r.name}`, amount: leftovers, unit: 'piece', loc: 'fridge', addedAt: now, expiresAt: now + 4 * DAY, leftoverOf: r.id, leftoverMacros: macrosPerServing });
        }
        const groceryAdds = ranOut.map((k) => ({ key: k, name: INGREDIENTS[k].name, amount: buyAmount(k, 1), unit: INGREDIENTS[k].unit, forRecipes: ['Ran out'] }));
        set({
          inventory: inv,
          cooked: { ...s.cooked, [r.id]: { count: (s.cooked[r.id]?.count ?? 0) + 1, last: now } },
          saved: s.saved.filter((x) => x !== r.id),
          grocery: mergeGrocery(s.grocery, groceryAdds),
          lastFridgeUpdate: { at: now, note: `after ${r.name}` },
          meals: ateServings > 0
            ? [...s.meals, { id: uid(), date: todayStr(), name: r.name, recipeId: r.id, servings: ateServings, source: 'recipe' as const, slot: slotFor(), at: now, confidence: 'high' as const, basis: 'Calculated from the recipe’s ingredients', macros: { kcal: macrosPerServing.kcal * ateServings, p: macrosPerServing.p * ateServings, c: macrosPerServing.c * ateServings, f: macrosPerServing.f * ateServings } }]
            : s.meals
        });
        if (rating || note) get().rate(r.id, rating, note);
        return { ranOut, used, leftovers };
      },

      addToGrocery: (items) => set((s) => ({ grocery: mergeGrocery(s.grocery, items) })),

      planRecipe: (r) => {
        const adds = shoppingFor(r, get().inventory);
        set((s) => ({ grocery: mergeGrocery(s.grocery, adds), saved: s.saved.includes(r.id) ? s.saved : [r.id, ...s.saved] }));
        return adds.length;
      },

      toggleGrocery: (id) => set((s) => ({ grocery: s.grocery.map((g) => (g.id === id ? { ...g, checked: !g.checked } : g)) })),
      removeGrocery: (id) => set((s) => ({ grocery: s.grocery.filter((g) => g.id !== id) })),

      moveCheckedToFridge: () => {
        const checked = get().grocery.filter((g) => g.checked);
        get().addInventory(checked.map((g) => ({ key: g.key, name: g.name, amount: g.amount, unit: g.unit })));
        set((s) => ({ grocery: s.grocery.filter((g) => !g.checked), lastFridgeUpdate: { at: Date.now(), note: 'after shopping' } }));
        return checked.length;
      },

      logMeal: (m) => set((s) => ({ meals: [...s.meals, { slot: slotFor(), at: Date.now(), ...m, id: uid() }] })),

      saveFood: (f) => {
        const s = get();
        const ex = s.foods.find((x) => (f.barcode && x.barcode === f.barcode) || x.id === f.id || x.name.trim().toLowerCase() === f.name.trim().toLowerCase());
        const saved: SavedFood = { ...(ex ?? {}), ...f, id: ex?.id ?? f.id, uses: (ex?.uses ?? 0) + 1, lastUsed: Date.now() };
        set({ foods: ex ? s.foods.map((x) => (x.id === ex.id ? saved : x)) : [...s.foods, saved] });
        return saved;
      },
      removeFood: (id) => set((s) => ({ foods: s.foods.filter((f) => f.id !== id) })),
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),

      eatLeftover: (id) => {
        const item = get().inventory.find((x) => x.id === id);
        if (!item?.leftoverMacros) return;
        get().logMeal({ date: todayStr(), name: item.name, recipeId: item.leftoverOf, servings: 1, macros: item.leftoverMacros, source: 'leftover', confidence: 'high', basis: 'Calculated from the recipe’s ingredients' });
        set((s) => ({
          inventory: s.inventory
            .map((x) => (x.id === id ? { ...x, amount: Math.round((x.amount - 1) * 10) / 10 } : x))
            .filter((x) => x.amount > 0.05)
        }));
      }
    });

export const useStore = create<State>()(
  persist(
    initState,
    {
      name: 'mise-v1',
      version: 2,
      partialize: (s) => {
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(s)) if (!ACTION_KEYS.includes(k) && k !== 'syncStatus') data[k] = v;
        return data as Partial<State>;
      },
      migrate: (persisted, version) => migrateState(persisted as Record<string, unknown>, version) as unknown as State,
      // keep new fields when loading older saved data
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}) }, goals: { ...current.goals, ...(p.goals ?? {}) } };
      }
    }
  )
);

/** Upgrades data saved by version 1 of the app (single user) to the two-person format. */
export function migrateState(s: Record<string, unknown>, version: number): Record<string, unknown> {
  if (version >= 2) return s;
  const out = { ...s };
  // ratings and notes used to live in cooked
  const cooked = (s.cooked ?? {}) as Record<string, { count: number; rating?: number; note?: string; last: number }>;
  const ratings: Record<string, Rating> = {};
  const newCooked: Record<string, CookedInfo> = {};
  for (const [id, c] of Object.entries(cooked)) {
    newCooked[id] = { count: c.count, last: c.last };
    if (c.rating || c.note) ratings[id] = { rating: c.rating, note: c.note, at: c.last };
  }
  out.cooked = newCooked;
  out.ratings = ratings;
  // people: "me" becomes a member profile; active flags become your cookingFor list
  const people = (s.people ?? []) as (Person & { active?: boolean })[];
  out.cookingFor = people.filter((p) => !p.isMe && p.active).map((p) => p.id);
  out.people = people.map(({ active: _a, isMe, ...p }) => (isMe ? { ...p, memberId: 'local' } : p));
  out.prices = ((s.prices ?? []) as PricePoint[]).map((p) => ({ ...p, id: p.id ?? uid() }));
  out.cuisines = [];
  return out;
}

export function allRecipes(s: Pick<State, 'myRecipes'>): Recipe[] {
  return [...STARTER_RECIPES, ...s.myRecipes];
}

export function findRecipe(id: string | undefined): Recipe | undefined {
  if (!id) return undefined;
  return STARTER_RECIPES.find((r) => r.id === id) ?? useStore.getState().myRecipes.find((r) => r.id === id);
}

/** Your rating, everyone else's, and the average. */
export function ratingSummary(s: Pick<State, 'ratings' | 'partners'>, recipeId: string) {
  const mine = s.ratings[recipeId]?.rating;
  const others = Object.entries(s.partners)
    .map(([id, p]) => ({ id, name: p.name, rating: p.ratings[recipeId]?.rating }))
    .filter((x) => x.rating);
  const all = [mine, ...others.map((o) => o.rating)].filter((x): x is number => !!x);
  return { mine, others, avg: all.length ? all.reduce((a, b) => a + b, 0) / all.length : undefined, count: all.length };
}

export function cuisinesOf(recipes: Recipe[]): string[] {
  return [...new Set(recipes.map((r) => r.cuisine))].sort((a, b) => a.localeCompare(b));
}

/** A small, realistic starting fridge so the app is useful on day one. */
export const SAMPLE_PANTRY: { key: string; amount: number }[] = [
  { key: 'egg', amount: 8 }, { key: 'chicken_thigh', amount: 700 }, { key: 'greek_yogurt', amount: 450 },
  { key: 'milk', amount: 1000 }, { key: 'butter', amount: 110 }, { key: 'cheddar', amount: 200 },
  { key: 'onion', amount: 3 }, { key: 'garlic', amount: 12 }, { key: 'bell_pepper', amount: 2 },
  { key: 'tomato', amount: 3 }, { key: 'spinach', amount: 150 }, { key: 'lime', amount: 2 },
  { key: 'jasmine_rice', amount: 900 }, { key: 'soy_sauce', amount: 250 }, { key: 'vinegar', amount: 400 },
  { key: 'canned_tomatoes', amount: 800 }, { key: 'black_beans', amount: 480 }, { key: 'spaghetti', amount: 450 },
  { key: 'cumin', amount: 40 }, { key: 'paprika', amount: 40 }, { key: 'chili_powder', amount: 40 },
  { key: 'bay_leaf', amount: 10 }, { key: 'honey', amount: 300 }, { key: 'oats', amount: 500 },
  { key: 'peas', amount: 450 }, { key: 'corn', amount: 450 }, { key: 'flour', amount: 1000 }, { key: 'sugar', amount: 800 }
];
