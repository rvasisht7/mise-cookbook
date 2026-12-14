import type { Allergen, BaseUnit, IngredientInfo, Location } from '../types';

/**
 * Ingredient table. Nutrition is per 100 g and is approximate, rounded from
 * USDA FoodData Central values for the raw / as-sold form. Prices are rough
 * US estimates used only until you scan a receipt with real prices.
 */
type Row = [
  key: string, name: string, unit: BaseUnit, gPerPiece: number | 0,
  kcal: number, p: number, c: number, f: number,
  loc: Location, shelfDays: number, price: number,
  allergens?: Allergen[], tags?: string[], extra?: Partial<IngredientInfo>
];

const rows: Row[] = [
  // Proteins
  ['chicken_thigh', 'Chicken thighs (boneless, skinless)', 'g', 0, 121, 19.7, 0, 4.1, 'fridge', 2, 0.77, [], ['poultry', 'meat']],
  ['chicken_breast', 'Chicken breast', 'g', 0, 120, 22.5, 0, 2.6, 'fridge', 2, 0.88, [], ['poultry', 'meat']],
  ['flank_steak', 'Flank steak', 'g', 0, 155, 21, 0, 7.5, 'fridge', 3, 2.2, [], ['beef', 'meat']],
  ['ground_turkey', 'Ground turkey (93% lean)', 'g', 0, 150, 18.7, 0, 8.3, 'fridge', 2, 1.1, [], ['poultry', 'meat']],
  ['ground_pork', 'Ground pork', 'g', 0, 263, 16.9, 0, 21.2, 'fridge', 2, 0.88, [], ['pork', 'meat']],
  ['salmon', 'Salmon fillets', 'g', 0, 208, 20.4, 0, 13.4, 'fridge', 2, 2.65, ['fish'], ['seafood', 'fish']],
  ['shrimp', 'Shrimp (peeled)', 'g', 0, 85, 20.1, 0, 0.5, 'freezer', 90, 2.2, ['shellfish'], ['seafood', 'shellfish']],
  ['tofu', 'Firm tofu', 'g', 0, 144, 17.3, 2.8, 8.7, 'fridge', 7, 0.55, ['soy']],
  ['egg', 'Eggs', 'piece', 50, 143, 12.6, 0.7, 9.5, 'fridge', 28, 0.3, ['egg']],
  // Dairy
  ['greek_yogurt', 'Greek yogurt (plain, nonfat)', 'g', 0, 59, 10.2, 3.6, 0.4, 'fridge', 14, 0.55, ['dairy']],
  ['yogurt', 'Plain yogurt (whole milk)', 'g', 0, 61, 3.5, 4.7, 3.3, 'fridge', 14, 0.4, ['dairy']],
  ['milk', 'Milk (2%)', 'g', 0, 50, 3.3, 4.8, 2, 'fridge', 7, 0.09, ['dairy']],
  ['heavy_cream', 'Heavy cream', 'g', 0, 340, 2.8, 2.7, 36, 'fridge', 10, 0.6, ['dairy']],
  ['butter', 'Butter', 'g', 0, 717, 0.9, 0.1, 81, 'fridge', 60, 1.0, ['dairy']],
  ['cheddar', 'Cheddar cheese', 'g', 0, 403, 24.9, 1.3, 33, 'fridge', 30, 1.3, ['dairy']],
  ['parmesan', 'Parmesan', 'g', 0, 392, 35.8, 3.2, 25.8, 'fridge', 60, 2.6, ['dairy']],
  ['feta', 'Feta or cotija', 'g', 0, 264, 14.2, 4.1, 21.3, 'fridge', 21, 1.8, ['dairy']],
  // Oils, sauces, condiments
  ['olive_oil', 'Olive oil', 'g', 0, 884, 0, 0, 100, 'pantry', 365, 1.1, [], [], { staple: true }],
  ['veg_oil', 'Neutral oil', 'g', 0, 884, 0, 0, 100, 'pantry', 365, 0.4, [], [], { staple: true }],
  ['sesame_oil', 'Toasted sesame oil', 'g', 0, 884, 0, 0, 100, 'pantry', 365, 2.0, ['sesame']],
  ['soy_sauce', 'Soy sauce', 'g', 0, 53, 8.1, 4.9, 0.6, 'pantry', 365, 0.7, ['soy', 'gluten']],
  ['fish_sauce', 'Fish sauce', 'g', 0, 35, 5.1, 3.6, 0, 'pantry', 365, 0.9, ['fish'], ['seafood', 'fish']],
  ['oyster_sauce', 'Oyster sauce', 'g', 0, 51, 1.4, 11, 0.3, 'fridge', 180, 0.8, ['shellfish', 'soy', 'gluten'], ['seafood', 'shellfish']],
  ['vinegar', 'White or cane vinegar', 'g', 0, 18, 0, 0, 0, 'pantry', 730, 0.2],
  ['rice_vinegar', 'Rice vinegar', 'g', 0, 18, 0, 0, 0, 'pantry', 730, 0.6],
  ['balsamic', 'Balsamic vinegar', 'g', 0, 88, 0.5, 17, 0, 'pantry', 730, 1.2],
  ['honey', 'Honey', 'g', 0, 304, 0.3, 82.4, 0, 'pantry', 730, 1.3],
  ['sugar', 'Sugar', 'g', 0, 387, 0, 100, 0, 'pantry', 730, 0.2],
  ['brown_sugar', 'Brown sugar', 'g', 0, 380, 0.1, 98, 0, 'pantry', 730, 0.3],
  ['gochujang', 'Gochujang', 'g', 0, 220, 5, 48, 2, 'fridge', 365, 1.2, ['soy', 'gluten']],
  ['tahini', 'Tahini', 'g', 0, 595, 17, 21.2, 53.8, 'pantry', 180, 1.8, ['sesame']],
  ['peanut_butter', 'Peanut butter', 'g', 0, 588, 25, 20, 50, 'pantry', 180, 0.9, ['peanut']],
  ['coconut_milk', 'Coconut milk (canned)', 'g', 0, 230, 2.3, 5.5, 23.8, 'pantry', 365, 0.6],
  ['mayo', 'Mayonnaise', 'g', 0, 680, 1, 0.6, 75, 'fridge', 60, 0.8, ['egg']],
  ['canned_tomatoes', 'Canned crushed tomatoes', 'g', 0, 32, 1.6, 7.3, 0.3, 'pantry', 365, 0.4],
  // Grains, starches, baking
  ['jasmine_rice', 'Jasmine rice (dry)', 'g', 0, 360, 6.6, 79.3, 0.6, 'pantry', 365, 0.4],
  ['glutinous_rice', 'Glutinous (sticky) rice (dry)', 'g', 0, 370, 6.8, 81.7, 0.6, 'pantry', 365, 0.6],
  ['spaghetti', 'Spaghetti (dry)', 'g', 0, 371, 13, 74.7, 1.5, 'pantry', 365, 0.4, ['gluten']],
  ['rice_noodles', 'Rice noodles (dry)', 'g', 0, 364, 6, 80, 0.6, 'pantry', 365, 0.9],
  ['corn_tortilla', 'Corn tortillas', 'piece', 26, 218, 5.7, 44.6, 2.9, 'fridge', 21, 0.12],
  ['gyoza_wrappers', 'Gyoza wrappers', 'piece', 8, 291, 9.8, 57.9, 1.8, 'freezer', 90, 0.1, ['gluten']],
  ['rice_paper', 'Rice paper wrappers', 'piece', 9, 333, 0.4, 82, 0.1, 'pantry', 365, 0.15],
  ['tortilla_chips', 'Tortilla chips', 'g', 0, 489, 7, 64, 23, 'pantry', 60, 0.8],
  ['baguette', 'Baguette', 'piece', 250, 274, 10.8, 51.9, 3, 'pantry', 3, 3.0, ['gluten']],
  ['flour', 'All-purpose flour', 'g', 0, 364, 10.3, 76.3, 1, 'pantry', 365, 0.15, ['gluten']],
  ['cornstarch', 'Cornstarch', 'g', 0, 381, 0.3, 91, 0.1, 'pantry', 730, 0.5],
  ['cocoa', 'Cocoa powder', 'g', 0, 228, 19.6, 57.9, 13.7, 'pantry', 730, 2.0],
  ['baking_powder', 'Baking powder', 'g', 0, 53, 0, 28, 0, 'pantry', 365, 0.5],
  ['baking_soda', 'Baking soda', 'g', 0, 0, 0, 0, 0, 'pantry', 730, 0.3],
  ['oats', 'Rolled oats', 'g', 0, 379, 13.2, 67.7, 6.5, 'pantry', 365, 0.4],
  ['chia', 'Chia seeds', 'g', 0, 486, 16.5, 42.1, 30.7, 'pantry', 365, 1.8],
  ['granola', 'Granola', 'g', 0, 471, 10, 64, 20, 'pantry', 90, 1.0, ['gluten', 'tree_nut']],
  // Beans, nuts, seeds
  ['chickpeas', 'Chickpeas (canned, drained)', 'g', 0, 139, 7, 22.5, 2.6, 'pantry', 365, 0.7],
  ['black_beans', 'Black beans (canned, drained)', 'g', 0, 91, 6, 16.6, 0.3, 'pantry', 365, 0.55],
  ['kidney_beans', 'Kidney beans (canned, drained)', 'g', 0, 84, 5.2, 15.3, 0.4, 'pantry', 365, 0.55],
  ['peanuts', 'Roasted peanuts', 'g', 0, 567, 25.8, 16.1, 49.2, 'pantry', 180, 0.9, ['peanut']],
  ['sesame_seeds', 'Sesame seeds', 'g', 0, 573, 17.7, 23.5, 49.7, 'pantry', 365, 2.0, ['sesame']],
  // Vegetables and herbs
  ['onion', 'Onion', 'piece', 150, 40, 1.1, 9.3, 0.1, 'pantry', 30, 0.8],
  ['garlic', 'Garlic', 'piece', 3, 149, 6.4, 33, 0.5, 'pantry', 60, 0.15, [], [], { pieceLabel: 'clove' }],
  ['ginger', 'Fresh ginger', 'g', 0, 80, 1.8, 17.8, 0.8, 'fridge', 21, 0.9],
  ['bell_pepper', 'Bell pepper', 'piece', 150, 31, 1, 6, 0.3, 'fridge', 7, 1.2],
  ['broccoli', 'Broccoli', 'g', 0, 34, 2.8, 6.6, 0.4, 'fridge', 5, 0.55],
  ['potatoes', 'Potatoes', 'g', 0, 77, 2, 17.5, 0.1, 'pantry', 30, 0.25],
  ['green_beans', 'Green beans', 'g', 0, 31, 1.8, 7, 0.2, 'fridge', 5, 0.6],
  ['spinach', 'Spinach', 'g', 0, 23, 2.9, 3.6, 0.4, 'fridge', 4, 0.9],
  ['cabbage', 'Green or napa cabbage', 'g', 0, 25, 1.3, 5.8, 0.1, 'fridge', 14, 0.25],
  ['carrot', 'Carrots', 'piece', 60, 41, 0.9, 9.6, 0.2, 'fridge', 21, 0.2],
  ['cucumber', 'Cucumber', 'piece', 300, 15, 0.7, 3.6, 0.1, 'fridge', 7, 0.8],
  ['tomato', 'Tomatoes', 'piece', 120, 18, 0.9, 3.9, 0.2, 'pantry', 5, 0.6],
  ['avocado', 'Avocados', 'piece', 150, 160, 2, 8.5, 14.7, 'pantry', 4, 1.25],
  ['lime', 'Limes', 'piece', 60, 30, 0.7, 10.5, 0.2, 'fridge', 21, 0.33],
  ['lemon', 'Lemons', 'piece', 80, 29, 1.1, 9.3, 0.3, 'fridge', 21, 0.6],
  ['jalapeno', 'Jalapeño', 'piece', 14, 29, 0.9, 6.5, 0.4, 'fridge', 10, 0.15],
  ['green_onion', 'Green onions', 'piece', 15, 32, 1.8, 7.3, 0.2, 'fridge', 7, 0.15],
  ['cilantro', 'Cilantro', 'g', 0, 23, 2.1, 3.7, 0.5, 'fridge', 5, 1.5],
  ['parsley', 'Parsley', 'g', 0, 36, 3, 6.3, 0.8, 'fridge', 7, 1.5],
  ['basil', 'Fresh basil', 'g', 0, 23, 3.2, 2.7, 0.6, 'fridge', 4, 4.0],
  ['mint', 'Fresh mint', 'g', 0, 70, 3.8, 15, 0.9, 'fridge', 5, 4.0],
  ['lettuce', 'Lettuce', 'g', 0, 15, 1.4, 2.9, 0.2, 'fridge', 5, 0.7],
  ['bean_sprouts', 'Bean sprouts', 'g', 0, 30, 3, 5.9, 0.2, 'fridge', 3, 0.6],
  ['corn', 'Corn kernels (frozen)', 'g', 0, 88, 3, 20.7, 0.8, 'freezer', 240, 0.4],
  ['peas', 'Peas (frozen)', 'g', 0, 77, 5.2, 13.6, 0.4, 'freezer', 240, 0.4],
  ['mango', 'Mangoes', 'piece', 200, 60, 0.8, 15, 0.4, 'pantry', 5, 1.0],
  ['banana', 'Bananas', 'piece', 118, 89, 1.1, 22.8, 0.3, 'pantry', 5, 0.25],
  ['berries', 'Mixed berries (frozen)', 'g', 0, 50, 0.7, 12, 0.3, 'freezer', 240, 0.9],
  ['bay_leaf', 'Bay leaves', 'piece', 0.2, 313, 7.6, 75, 8.4, 'pantry', 365, 0.1],
  // Spices and staples
  ['salt', 'Salt', 'g', 0, 0, 0, 0, 0, 'pantry', 3650, 0.05, [], [], { staple: true }],
  ['black_pepper', 'Black pepper', 'g', 0, 251, 10.4, 64, 3.3, 'pantry', 730, 2.0, [], [], { staple: true }],
  ['water', 'Water', 'g', 0, 0, 0, 0, 0, 'pantry', 9999, 0, [], [], { staple: true }],
  ['cumin', 'Ground cumin', 'g', 0, 375, 17.8, 44.2, 22.3, 'pantry', 730, 2.0],
  ['paprika', 'Paprika', 'g', 0, 282, 14.1, 54, 12.9, 'pantry', 730, 2.0],
  ['chili_powder', 'Chili powder', 'g', 0, 282, 13.5, 50, 14.3, 'pantry', 730, 2.0],
  ['chili_flakes', 'Red pepper flakes', 'g', 0, 318, 12, 56.6, 17.3, 'pantry', 730, 2.0],
  ['garam_masala', 'Garam masala', 'g', 0, 379, 15, 45, 15, 'pantry', 730, 2.5],
  ['turmeric', 'Ground turmeric', 'g', 0, 312, 9.7, 67, 3.3, 'pantry', 730, 2.0],
  ['oregano', 'Dried oregano', 'g', 0, 265, 9, 69, 4.3, 'pantry', 730, 2.0],
  ['cinnamon', 'Ground cinnamon', 'g', 0, 247, 4, 81, 1.2, 'pantry', 730, 2.0]
];

export const INGREDIENTS: Record<string, IngredientInfo> = Object.fromEntries(
  rows.map(([key, name, unit, gPerPiece, kcal, p, c, f, loc, shelfDays, price, allergens, tags, extra]) => [
    key,
    {
      key, name, unit, kcal, p, c, f, loc, shelfDays, price,
      ...(gPerPiece ? { gPerPiece } : {}),
      allergens: allergens ?? [],
      tags: tags ?? [],
      ...(extra ?? {})
    } satisfies IngredientInfo
  ])
);

/** Typical store package, in the ingredient's base unit, so the grocery list asks for things you can buy. */
const PACKS: Record<string, number> = {
  chicken_thigh: 680, chicken_breast: 680, flank_steak: 680, ground_turkey: 454, ground_pork: 454, salmon: 454, shrimp: 454, tofu: 397,
  egg: 12, greek_yogurt: 907, yogurt: 907, milk: 3785, heavy_cream: 473, butter: 454, cheddar: 227, parmesan: 142, feta: 170,
  sesame_oil: 150, soy_sauce: 296, fish_sauce: 200, oyster_sauce: 255, rice_vinegar: 355, balsamic: 250, honey: 340, gochujang: 500,
  tahini: 454, peanut_butter: 454, coconut_milk: 400, mayo: 887, canned_tomatoes: 794, jasmine_rice: 907, glutinous_rice: 907,
  spaghetti: 454, rice_noodles: 400, corn_tortilla: 30, gyoza_wrappers: 50, rice_paper: 30, tortilla_chips: 368, baguette: 1,
  flour: 2268, cornstarch: 454, cocoa: 226, oats: 1190, chia: 340, granola: 340, chickpeas: 240, black_beans: 240, kidney_beans: 240,
  peanuts: 454, sesame_seeds: 100, ginger: 100, broccoli: 450, potatoes: 1360, green_beans: 450, spinach: 142, cabbage: 900,
  carrot: 8, cilantro: 60, parsley: 60, basil: 21, mint: 21, lettuce: 300, bean_sprouts: 340, corn: 454, peas: 454, berries: 454,
  bay_leaf: 20, vinegar: 946, brown_sugar: 907, sugar: 1814, baking_powder: 230, baking_soda: 454, garlic: 10
};
const SPICE_PACK = 50;
export function packSize(key: string): number {
  if (PACKS[key]) return PACKS[key];
  const info = INGREDIENTS[key];
  if (!info) return 1;
  if (info.unit === 'piece') return 1;
  return ['cumin', 'paprika', 'chili_powder', 'chili_flakes', 'garam_masala', 'turmeric', 'oregano', 'cinnamon', 'black_pepper'].includes(key) ? SPICE_PACK : 450;
}
/** Round a needed amount up to whole packages. */
export function buyAmount(key: string, need: number): number {
  const pack = packSize(key);
  return Math.max(1, Math.ceil(need / pack - 0.05)) * pack;
}

const LIQUIDS = new Set(['milk', 'heavy_cream', 'coconut_milk', 'soy_sauce', 'vinegar', 'rice_vinegar', 'fish_sauce', 'sesame_oil', 'olive_oil', 'veg_oil', 'balsamic']);

export function ingredient(key: string): IngredientInfo | undefined {
  return INGREDIENTS[key];
}

/** "1.5 lb" style label for an amount of an ingredient in its base unit. */
export function formatAmount(key: string | undefined, amount: number, unit: 'g' | 'piece'): string {
  const info = key ? INGREDIENTS[key] : undefined;
  if (unit === 'piece') {
    const n = Math.round(amount * 10) / 10;
    const label = info?.pieceLabel ?? '';
    return label ? `${n} ${label}${n === 1 ? '' : 's'}` : `${n}`;
  }
  if (key && LIQUIDS.has(key)) {
    if (amount >= 3785 * 0.9) return `${(amount / 3785).toFixed(1).replace(/\.0$/, '')} gal`;
    if (amount >= 200) return `${(amount / 236.6).toFixed(1).replace(/\.0$/, '')} cups`;
    return `${Math.round(amount / 14.8)} tbsp`;
  }
  if (amount >= 454 * 0.75) return `${(amount / 453.6).toFixed(1).replace(/\.0$/, '')} lb`;
  if (amount >= 28) return `${Math.round(amount / 28.35)} oz`;
  return `${Math.round(amount)} g`;
}

/** Compact list for prompts: "key: name" lines. */
export function ingredientKeyList(): string {
  return Object.values(INGREDIENTS).map((i) => `${i.key} (${i.unit === 'piece' ? 'counted in ' + (i.pieceLabel ?? 'pieces') : 'grams'}): ${i.name}`).join('\n');
}
