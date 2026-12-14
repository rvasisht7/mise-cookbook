import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { buyAmount, INGREDIENTS } from '../data/ingredients';
import { STARTER_RECIPES } from '../data/recipes';
import type {
  ActivityLog, Course, GroceryItem, Goals, InventoryItem, Location, MealLog, Person, PricePoint, Recipe, Settings, SortMode
} from '../types';
import { DAY, deductRecipe, learn, mergeGrocery, shoppingFor, todayStr, uid, type TasteWeights } from './core';

export const DEFAULT_EQUIPMENT: Record<string, boolean> = {
  Stovetop: true, Oven: true, Microwave: true, Blender: true, 'Air fryer': true, 'Rice cooker': true,
  Grill: false, 'Instant Pot': false, 'Slow cooker': false, 'Stand mixer': false
};

export interface NewItem { key?: string; name: string; amount: number; unit: 'g' | 'piece'; loc?: Location; expiresAt?: number }

export interface CookedInfo { count: number; rating?: number; note?: string; last: number }

export interface State {
  settings: Settings;
  goals: Goals;
  people: Person[];
  equipment: Record<string, boolean>;
  taste: TasteWeights;
  swipes: Record<string, { liked: boolean; at: number }>;
  saved: string[];
  cooked: Record<string, CookedInfo>;
  myRecipes: Recipe[];
  inventory: InventoryItem[];
  grocery: GroceryItem[];
  prices: PricePoint[];
  meals: MealLog[];
  weights: { date: string; lb: number }[];
  steps: Record<string, number>;
  activities: ActivityLog[];
  mode: SortMode;
  course: Course | 'All';
  lastFridgeUpdate?: { at: number; note: string };

  // actions
  set: (patch: Partial<State>) => void;
  swipe: (r: Recipe, liked: boolean) => void;
  toggleSaved: (id: string) => void;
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
  removeMeal: (id: string) => void;
  eatLeftover: (id: string) => void;
}

const defaultSettings: Settings = {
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

export function expiryFor(key: string | undefined, loc: Location, now = Date.now()): number | undefined {
  const info = key ? INGREDIENTS[key] : undefined;
  if (!info) return loc === 'fridge' ? now + 5 * DAY : undefined;
  if (info.staple) return undefined;
  const days = loc === 'freezer' && info.loc !== 'freezer' ? 90 : info.shelfDays;
  return days >= 365 ? undefined : now + days * DAY;
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      settings: defaultSettings,
      goals: { kcal: 2200, p: 160, c: 220, f: 70, steps: 10000 },
      people: [{ id: 'me', name: 'Me', allergies: [], avoid: [], active: true, isMe: true }],
      equipment: DEFAULT_EQUIPMENT,
      taste: {},
      swipes: {},
      saved: [],
      cooked: {},
      myRecipes: [],
      inventory: [],
      grocery: [],
      prices: [],
      meals: [],
      weights: [],
      steps: {},
      activities: [],
      mode: 'best',
      course: 'All',

      set: (patch) => set(patch),

      swipe: (r, liked) =>
        set((s) => ({
          swipes: { ...s.swipes, [r.id]: { liked, at: Date.now() } },
          taste: learn(s.taste, r, liked ? 1 : -0.5),
          saved: liked && !s.saved.includes(r.id) ? [r.id, ...s.saved] : s.saved
        })),

      toggleSaved: (id) => set((s) => ({ saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [id, ...s.saved] })),

      addInventory: (items) =>
        set((s) => {
          const now = Date.now();
          const added: InventoryItem[] = items.map((it) => {
            const loc = it.loc ?? (it.key ? INGREDIENTS[it.key]?.loc : undefined) ?? 'fridge';
            return { ...it, id: uid(), addedAt: now, loc, expiresAt: it.expiresAt ?? expiryFor(it.key, loc, now) };
          });
          // merge same-key items with the same location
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
        const prev = s.cooked[r.id];
        let taste = s.taste;
        if (rating) taste = learn(taste, r, (rating - 3) * 0.8);
        const groceryAdds = ranOut.map((k) => ({ key: k, name: INGREDIENTS[k].name, amount: buyAmount(k, 1), unit: INGREDIENTS[k].unit, forRecipes: ['Ran out'] }));
        set({
          inventory: inv,
          taste,
          cooked: { ...s.cooked, [r.id]: { count: (prev?.count ?? 0) + 1, rating: rating ?? prev?.rating, note: note || prev?.note, last: now } },
          saved: s.saved.filter((x) => x !== r.id),
          grocery: mergeGrocery(s.grocery, groceryAdds),
          lastFridgeUpdate: { at: now, note: `after ${r.name}` },
          meals: ateServings > 0
            ? [...s.meals, { id: uid(), date: todayStr(), name: r.name, recipeId: r.id, servings: ateServings, macros: { kcal: macrosPerServing.kcal * ateServings, p: macrosPerServing.p * ateServings, c: macrosPerServing.c * ateServings, f: macrosPerServing.f * ateServings } }]
            : s.meals
        });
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

      logMeal: (m) => set((s) => ({ meals: [...s.meals, { ...m, id: uid() }] })),
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),

      eatLeftover: (id) => {
        const item = get().inventory.find((x) => x.id === id);
        if (!item?.leftoverMacros) return;
        get().logMeal({ date: todayStr(), name: item.name, recipeId: item.leftoverOf, servings: 1, macros: item.leftoverMacros });
        set((s) => ({
          inventory: s.inventory
            .map((x) => (x.id === id ? { ...x, amount: Math.round((x.amount - 1) * 10) / 10 } : x))
            .filter((x) => x.amount > 0.05)
        }));
      }
    }),
    {
      name: 'mise-v1',
      version: 1,
      // keep new settings fields when loading older saved data
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}) }, goals: { ...current.goals, ...(p.goals ?? {}) } };
      },
      partialize: (s) => {
        // functions are not persisted
        const { set: _a, swipe: _b, toggleSaved: _c, addInventory: _d, updateInventory: _e, removeInventory: _f, finishCooking: _g, addToGrocery: _h, planRecipe: _i, toggleGrocery: _j, removeGrocery: _k, moveCheckedToFridge: _l, logMeal: _m, removeMeal: _n, eatLeftover: _o, ...data } = s;
        return data;
      }
    }
  )
);

export function allRecipes(s: Pick<State, 'myRecipes'>): Recipe[] {
  return [...STARTER_RECIPES, ...s.myRecipes];
}

export function findRecipe(id: string | undefined): Recipe | undefined {
  if (!id) return undefined;
  return STARTER_RECIPES.find((r) => r.id === id) ?? useStore.getState().myRecipes.find((r) => r.id === id);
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
