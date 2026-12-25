import type { FoodItem, Macros, MealLog, MealSlot, SavedFood } from '../types';
import { getBackend } from './backend';
import { addMacros, roundMacros, scaleMacros, uid, ZERO } from './core';

/** Breakfast, lunch, dinner or snack from the time of day. */
export function slotFor(d = new Date()): MealSlot {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 4 && h < 10.5) return 'Breakfast';
  if (h >= 10.5 && h < 15) return 'Lunch';
  if (h >= 17 && h < 21.5) return 'Dinner';
  return 'Snack';
}

export const sumItems = (items: FoodItem[]): Macros => roundMacros(items.reduce((a, i) => addMacros(a, i.macros), ZERO));

/** Scales one item to a new portion (1 = as estimated). */
export function scaleItem(item: FoodItem, factor: number): FoodItem {
  return { ...item, grams: item.grams ? Math.round(item.grams * factor) : undefined, macros: scaleMacros(item.macros, factor) };
}

/** The last different things you logged, newest first, for one-tap re-logging. */
export function recentMeals(meals: MealLog[], limit = 8): MealLog[] {
  const seen = new Set<string>();
  const out: MealLog[] = [];
  for (const m of [...meals].sort((a, b) => (b.at ?? Date.parse(b.date)) - (a.at ?? Date.parse(a.date)) || b.id.localeCompare(a.id))) {
    const key = m.name.trim().toLowerCase() + '|' + Math.round(m.macros.kcal);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Open Food Facts (packaged foods by barcode)
// ---------------------------------------------------------------------------

type Nutriments = Record<string, number | string | undefined>;
interface OffProduct { code?: string; product_name?: string; product_name_en?: string; brands?: string; serving_size?: string; serving_quantity?: number | string; quantity?: string; nutriments?: Nutriments }

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};

function macrosFrom(n: Nutriments, suffix: '_100g' | '_serving'): Macros | undefined {
  let kcal = num(n[`energy-kcal${suffix}`]);
  const kj = num(n[`energy-kj${suffix}`]) ?? num(n[`energy${suffix}`]);
  if (kcal === undefined && kj !== undefined) kcal = kj / 4.184;
  const p = num(n[`proteins${suffix}`]), c = num(n[`carbohydrates${suffix}`]), f = num(n[`fat${suffix}`]);
  if (kcal === undefined && p === undefined && c === undefined && f === undefined) return undefined;
  const m = { p: p ?? 0, c: c ?? 0, f: f ?? 0, kcal: kcal ?? 0 };
  if (kcal === undefined) m.kcal = m.p * 4 + m.c * 4 + m.f * 9;
  return m;
}

/** Turns an Open Food Facts product into a saved food. Returns null when the label data is missing. */
export function parseOffProduct(json: { status?: number; product?: OffProduct }, barcode: string): SavedFood | null {
  const p = json?.product;
  if (!p || json.status === 0) return null;
  const n = p.nutriments ?? {};
  const per100 = macrosFrom(n, '_100g');
  const perServing = macrosFrom(n, '_serving');
  const servingGrams = num(p.serving_quantity);
  const name = (p.product_name_en || p.product_name || '').trim();
  if (!name || (!per100 && !perServing)) return null;
  let macros: Macros;
  let servingLabel: string;
  if (perServing) {
    macros = perServing;
    servingLabel = p.serving_size?.trim() || (servingGrams ? `${servingGrams} g` : '1 serving');
  } else if (per100 && servingGrams) {
    macros = scaleMacros(per100, servingGrams / 100);
    servingLabel = p.serving_size?.trim() || `${servingGrams} g`;
  } else {
    macros = per100!;
    servingLabel = '100 g';
  }
  const brand = p.brands?.split(',')[0]?.trim() || undefined;
  return {
    id: 'bc-' + barcode,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name,
    brand, barcode,
    servingLabel,
    servingGrams: servingGrams ?? (servingLabel === '100 g' ? 100 : undefined),
    macros: roundMacros1(macros),
    per100g: per100 ? roundMacros1(per100) : undefined,
    source: 'barcode',
    basis: 'From the package label (Open Food Facts)',
    confidence: 'high',
    uses: 0,
    lastUsed: 0
  };
}

const roundMacros1 = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), p: Math.round(m.p * 10) / 10, c: Math.round(m.c * 10) / 10, f: Math.round(m.f * 10) / 10 });

export const validBarcode = (s: string) => /^\d{6,14}$/.test(s.trim());

/** Looks a barcode up in Open Food Facts (through your server when signed in). */
export async function lookupBarcode(barcode: string): Promise<SavedFood | null> {
  const code = barcode.trim();
  if (!validBarcode(code)) throw new Error('That doesn’t look like a barcode number.');
  // US UPC-A codes are 12 digits; the database often stores them with a leading 0 (EAN-13)
  const alt = code.length === 12 ? '0' + code : code.length === 13 && code.startsWith('0') ? code.slice(1) : null;
  const first = await lookupOne(code);
  return first ?? (alt ? lookupOne(alt).then((r) => (r ? { ...r, barcode: code, id: 'bc-' + code } : null)) : null);
}

async function lookupOne(code: string): Promise<SavedFood | null> {
  const backend = getBackend();
  const json = backend
    ? await backend.invoke<{ status?: number; product?: OffProduct }>('food-lookup', { barcode: code })
    : await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,quantity`).then((r) => r.json());
  return parseOffProduct(json, code);
}

/** A meal entry for a saved food eaten in some number of servings. */
export function itemsForFood(f: SavedFood, servings: number): FoodItem[] {
  return [{ name: f.name, grams: f.servingGrams ? Math.round(f.servingGrams * servings) : undefined, macros: scaleMacros(f.macros, servings) }];
}

export function newFoodId() { return 'f-' + uid(); }
