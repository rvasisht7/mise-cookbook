import { buyAmount, INGREDIENTS } from '../data/ingredients';
import type {
  Allergen, GroceryItem, Goals, InventoryItem, Macros, Person, PricePoint, Recipe, RecipeIngredient, SortMode
} from '../types';

// ---------- small helpers ----------
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const DAY = 86_400_000;
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
export const money = (n: number) => `$${n.toFixed(2)}`;

// ---------- nutrition ----------
export function gramsOf(line: { k: string; amt: number; custom?: unknown }): number {
  const info = INGREDIENTS[line.k];
  if (!info) return line.amt; // custom ingredients are stored in grams
  return info.unit === 'piece' ? line.amt * (info.gPerPiece ?? 0) : line.amt;
}

export function lineMacros(line: RecipeIngredient): Macros {
  const g = gramsOf(line);
  const src = INGREDIENTS[line.k] ?? line.custom;
  if (!src) return { kcal: 0, p: 0, c: 0, f: 0 };
  const m = g / 100;
  return { kcal: src.kcal * m, p: src.p * m, c: src.c * m, f: src.f * m };
}

export const addMacros = (a: Macros, b: Macros): Macros => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f });
export const scaleMacros = (a: Macros, s: number): Macros => ({ kcal: a.kcal * s, p: a.p * s, c: a.c * s, f: a.f * s });
export const ZERO: Macros = { kcal: 0, p: 0, c: 0, f: 0 };
export const roundMacros = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), p: Math.round(m.p), c: Math.round(m.c), f: Math.round(m.f) });

/** Macros for one serving. Optional ingredients are left out. */
export function recipeMacros(r: Recipe): Macros {
  const total = r.ingredients.filter((l) => !l.optional).reduce((acc, l) => addMacros(acc, lineMacros(l)), ZERO);
  return roundMacros(scaleMacros(total, 1 / r.servings));
}

// ---------- allergens & avoid lists ----------
export function lineAllergens(l: RecipeIngredient): Allergen[] {
  return INGREDIENTS[l.k]?.allergens ?? l.custom?.allergens ?? [];
}
export function recipeAllergens(r: Recipe): Allergen[] {
  return [...new Set(r.ingredients.flatMap(lineAllergens))];
}

function lineTerms(l: RecipeIngredient): string[] {
  const info = INGREDIENTS[l.k];
  return [l.k, info?.name ?? l.custom?.name ?? '', l.text, ...(info?.tags ?? l.custom?.tags ?? [])].map(norm);
}

const VEGETARIAN = ['meat', 'poultry', 'beef', 'pork', 'seafood', 'fish', 'shellfish'];

/** Does the recipe hit an "avoid" term? Checks ingredient names, keys, diet tags and cuisine. */
export function hitsAvoid(r: Recipe, term: string): boolean {
  const t = norm(term);
  if (!t) return false;
  if (t === 'vegetarian' || t === 'meat') return r.ingredients.some((l) => (INGREDIENTS[l.k]?.tags ?? l.custom?.tags ?? []).some((x) => VEGETARIAN.includes(x)));
  if (norm(r.cuisine) === t) return true;
  const singular = t.endsWith('s') ? t.slice(0, -1) : t;
  return r.ingredients.some((l) => !l.optional && lineTerms(l).some((x) => x.includes(singular) || x.split(' ').includes(t)));
}

export interface FilterContext {
  equipment: Record<string, boolean>;
  people: Person[];
  maxTimeMin: number;
  maxCostPerServing: number;
}

export interface FilterResult { ok: boolean; reasons: string[] }

export function checkRecipe(r: Recipe, ctx: FilterContext, costPerServing: number): FilterResult {
  const reasons: string[] = [];
  for (const eq of r.equipment) if (ctx.equipment[eq] === false) reasons.push(`Needs a ${eq.toLowerCase()}`);
  const allergens = recipeAllergens(r);
  for (const p of ctx.people.filter((x) => x.active)) {
    for (const a of p.allergies) if (allergens.includes(a)) reasons.push(`${p.isMe ? 'Your' : p.name + '’s'} allergy: ${a.replace('_', ' ')}`);
    for (const term of p.avoid) if (hitsAvoid(r, term)) reasons.push(`${p.isMe ? 'You avoid' : p.name + ' avoids'} ${term}`);
  }
  if (r.timeMin > ctx.maxTimeMin) reasons.push(`Takes ${r.timeMin} min`);
  if (costPerServing > ctx.maxCostPerServing) reasons.push(`Over budget per serving`);
  return { ok: reasons.length === 0, reasons };
}

// ---------- prices ----------
export interface PriceBook { points: PricePoint[] }

/** Latest unit price for an ingredient at a store, from receipts. */
export function latestPrice(points: PricePoint[], key: string | undefined, name: string, store?: string): PricePoint | undefined {
  const n = norm(name);
  return points
    .filter((p) => (key ? p.key === key : norm(p.name) === n) && (!store || p.store === store))
    .sort((a, b) => b.date - a.date)[0];
}

export type PriceSource = 'this-store' | 'other-store' | 'estimate';

/** Price per base unit. Falls back from this store's receipts, to any receipt, to the built-in estimate. */
export function unitPrice(points: PricePoint[], key: string | undefined, name: string, store?: string): { price: number; source: PriceSource } {
  const here = store ? latestPrice(points, key, name, store) : latestPrice(points, key, name);
  if (here) return { price: here.unitPrice, source: store ? 'this-store' : 'other-store' };
  const any = store ? latestPrice(points, key, name) : undefined;
  if (any) return { price: any.unitPrice, source: 'other-store' };
  const info = key ? INGREDIENTS[key] : undefined;
  return { price: info?.price ?? 0, source: 'estimate' };
}

/** Cost of an amount in base units (g or piece). */
export function costOf(points: PricePoint[], key: string | undefined, name: string, amount: number, unit: 'g' | 'piece', store?: string): number {
  const { price } = unitPrice(points, key, name, store);
  return unit === 'g' ? (amount / 100) * price : amount * price;
}

export function recipeCostPerServing(r: Recipe, points: PricePoint[]): number {
  const total = r.ingredients.filter((l) => !l.optional).reduce((acc, l) => {
    const info = INGREDIENTS[l.k];
    if (!info) return acc;
    // staples like salt are tiny; still count them
    return acc + costOf(points, l.k, info.name, l.amt, info.unit);
  }, 0);
  return total / r.servings;
}

// ---------- inventory ----------
export function inventoryAmount(inv: InventoryItem[], key: string): number {
  return inv.filter((i) => i.key === key && !i.leftoverOf).reduce((a, i) => a + i.amount, 0);
}

export interface FridgeMatch { have: number; need: number; missing: RecipeIngredient[]; ratio: number }

/** How much of a recipe you can make from what you have. Staples are assumed on hand. */
export function fridgeMatch(r: Recipe, inv: InventoryItem[]): FridgeMatch {
  const lines = r.ingredients.filter((l) => !l.optional && !INGREDIENTS[l.k]?.staple);
  const missing: RecipeIngredient[] = [];
  let have = 0;
  for (const l of lines) {
    const amt = inventoryAmount(inv, l.k);
    if (amt >= l.amt * 0.6) have++;
    else missing.push(l);
  }
  return { have, need: lines.length, missing, ratio: lines.length ? have / lines.length : 1 };
}

/** Remove what a recipe used. Returns the new inventory and ingredients that ran out. */
export function deductRecipe(inv: InventoryItem[], r: Recipe, batches = 1): { inventory: InventoryItem[]; ranOut: string[]; used: { name: string; amount: number; unit: 'g' | 'piece'; key: string; left: number }[] } {
  let next = inv.map((x) => ({ ...x }));
  const ranOut: string[] = [];
  const used: { name: string; amount: number; unit: 'g' | 'piece'; key: string; left: number }[] = [];
  for (const l of r.ingredients) {
    const info = INGREDIENTS[l.k];
    if (!info || info.staple || l.optional) continue;
    let need = l.amt * batches;
    const had = inventoryAmount(next, l.k);
    if (had <= 0) continue; // wasn't tracked, nothing to subtract
    // use the oldest items first
    for (const item of next.filter((x) => x.key === l.k && !x.leftoverOf).sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity))) {
      if (need <= 0) break;
      const take = Math.min(item.amount, need);
      item.amount -= take;
      need -= take;
    }
    next = next.filter((x) => x.amount > 0.001 || x.leftoverOf);
    const left = inventoryAmount(next, l.k);
    used.push({ name: info.name, amount: Math.min(had, l.amt * batches), unit: info.unit, key: l.k, left });
    if (left <= 0.001) ranOut.push(l.k);
  }
  return { inventory: next, ranOut, used };
}

export function freshness(item: InventoryItem, now = Date.now()): { daysLeft: number | null; tone: 'red' | 'amber' | 'green' } {
  if (!item.expiresAt) return { daysLeft: null, tone: 'green' };
  const daysLeft = Math.ceil((item.expiresAt - now) / DAY);
  return { daysLeft, tone: daysLeft <= 2 ? 'red' : daysLeft <= 5 ? 'amber' : 'green' };
}

/** Ingredients needed for a recipe that you don't have enough of, as grocery lines. */
export function shoppingFor(r: Recipe, inv: InventoryItem[], servings = r.servings): Omit<GroceryItem, 'id' | 'checked'>[] {
  const scale = servings / r.servings;
  const out: Omit<GroceryItem, 'id' | 'checked'>[] = [];
  for (const l of r.ingredients) {
    const info = INGREDIENTS[l.k];
    if (!info || info.staple || l.optional) continue;
    const need = l.amt * scale - inventoryAmount(inv, l.k);
    if (need > 0.001) out.push({ key: l.k, name: info.name, amount: buyAmount(l.k, need), unit: info.unit, forRecipes: [r.name] });
  }
  return out;
}

export function mergeGrocery(list: GroceryItem[], add: Omit<GroceryItem, 'id' | 'checked'>[]): GroceryItem[] {
  const next = list.map((x) => ({ ...x, forRecipes: [...x.forRecipes] }));
  for (const a of add) {
    const ex = next.find((x) => !x.checked && (a.key ? x.key === a.key : norm(x.name) === norm(a.name)));
    if (ex) {
      ex.amount = a.key ? Math.max(ex.amount, a.amount) : ex.amount + a.amount;
      for (const r of a.forRecipes) if (!ex.forRecipes.includes(r)) ex.forRecipes.push(r);
    } else next.push({ ...a, id: uid(), checked: false, addedAt: Date.now() });
  }
  return next;
}

// ---------- taste model & scoring ----------
export type TasteWeights = Record<string, number>;

/** Features used to learn taste: cuisine, course, main ingredients and diet tags. */
export function features(r: Recipe): string[] {
  const out = new Set<string>([`cuisine:${r.cuisine}`, `course:${r.course}`]);
  // the four heaviest non-staple ingredients describe the dish best
  const heavy = r.ingredients
    .filter((l) => !INGREDIENTS[l.k]?.staple && !l.optional)
    .map((l) => ({ k: l.k, g: gramsOf(l) }))
    .sort((a, b) => b.g - a.g)
    .slice(0, 4);
  for (const h of heavy) out.add(`ing:${h.k}`);
  for (const l of r.ingredients) for (const t of INGREDIENTS[l.k]?.tags ?? []) out.add(`tag:${t}`);
  return [...out];
}

export function learn(w: TasteWeights, r: Recipe, signal: number, rate = 0.35): TasteWeights {
  const next = { ...w };
  for (const f of features(r)) next[f] = Math.max(-3, Math.min(3, (next[f] ?? 0) + signal * rate));
  return next;
}

export function tasteScore(w: TasteWeights, r: Recipe): number {
  const fs = features(r);
  const sum = fs.reduce((a, f) => a + (w[f] ?? 0), 0);
  return Math.tanh(sum / Math.sqrt(fs.length)); // -1..1
}

export interface ScoreInput {
  taste: TasteWeights;
  inventory: InventoryItem[];
  prices: PricePoint[];
  remaining: Macros; // what's left of today's goals
  goals: Goals;
  mode: SortMode;
}

export interface Scored {
  recipe: Recipe;
  score: number;
  macros: Macros;
  cost: number;
  match: FridgeMatch;
  why: string;
}

const MODE_WEIGHTS: Record<SortMode, { taste: number; fridge: number; cost: number; ease: number; goal: number }> = {
  best: { taste: 1.2, fridge: 0.8, cost: 0.4, ease: 0.3, goal: 0.6 },
  cheapest: { taste: 0.6, fridge: 0.5, cost: 1.6, ease: 0.2, goal: 0.3 },
  quickest: { taste: 0.6, fridge: 0.5, cost: 0.3, ease: 1.6, goal: 0.3 },
  fridge: { taste: 0.6, fridge: 1.8, cost: 0.3, ease: 0.2, goal: 0.3 },
  protein: { taste: 0.6, fridge: 0.4, cost: 0.3, ease: 0.2, goal: 1.8 }
};

export function scoreRecipe(r: Recipe, s: ScoreInput): Scored {
  const macros = recipeMacros(r);
  const cost = recipeCostPerServing(r, s.prices);
  const match = fridgeMatch(r, s.inventory);
  const w = MODE_WEIGHTS[s.mode];

  const taste = tasteScore(s.taste, r);
  const fridge = match.ratio * 2 - 1; // -1..1
  const costScore = 1 - Math.min(2, cost / 2.5); // $0 → 1, $2.50 → 0, $5+ → -1
  const ease = 1 - Math.min(2, r.timeMin / 30) + (r.difficulty === 1 ? 0.2 : r.difficulty === 3 ? -0.3 : 0);

  // goal fit: protein density helps when protein is still needed; too many calories hurts
  const proteinNeed = Math.max(0, s.remaining.p) / Math.max(1, s.goals.p);
  const proteinDensity = macros.kcal > 0 ? (macros.p * 4) / macros.kcal : 0; // share of calories from protein
  const over = s.remaining.kcal > 0 ? Math.max(0, macros.kcal - s.remaining.kcal) / 400 : macros.kcal / 400;
  const goal = proteinNeed * (proteinDensity * 3 - 0.5) - over;

  const score = w.taste * taste + w.fridge * fridge + w.cost * costScore + w.ease * ease + w.goal * goal;

  const reasons: string[] = [];
  if (taste > 0.25) reasons.push(tasteReason(s.taste, r));
  if (match.need > 0 && match.ratio >= 0.6) reasons.push(`uses ${match.have} of ${match.need} things you have`);
  if (proteinNeed > 0.2 && proteinDensity > 0.28) reasons.push(`helps close today’s protein gap`);
  if (cost < 1.75) reasons.push('cheap');
  if (r.timeMin <= 20) reasons.push('quick');
  const why = reasons.length ? capitalize(reasons.slice(0, 2).join(', ')) + '.' : r.blurb ?? '';

  return { recipe: r, score, macros, cost, match, why };
}

const TAG_WORDS: Record<string, string> = { poultry: 'chicken and turkey', beef: 'beef', pork: 'pork', seafood: 'seafood', fish: 'fish', shellfish: 'shellfish', meat: 'meaty' };

/** Names the strongest thing you've liked that this dish has, e.g. "You like dishes with chicken thighs". */
export function tasteReason(w: TasteWeights, r: Recipe): string {
  const top = features(r).map((f) => ({ f, v: w[f] ?? 0 })).sort((a, b) => b.v - a.v)[0];
  if (!top || top.v <= 0) return 'Close to dishes you’ve liked';
  const [type, value] = top.f.split(':');
  if (type === 'cuisine') return `You’ve liked ${value} dishes`;
  if (type === 'ing') return `You like dishes with ${(INGREDIENTS[value]?.name ?? value).replace(/\s*\(.*\)$/, '').toLowerCase()}`;
  if (type === 'tag') return `You like ${TAG_WORDS[value] ?? value} dishes`;
  return `You’ve liked ${value.toLowerCase()}`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Today's remaining macros. */
export function remainingToday(goals: Goals, eaten: Macros): Macros {
  return { kcal: goals.kcal - eaten.kcal, p: goals.p - eaten.p, c: goals.c - eaten.c, f: goals.f - eaten.f };
}
