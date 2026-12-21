import { describe, expect, it } from 'vitest';
import { INGREDIENTS } from '../data/ingredients';
import { STARTER_RECIPES } from '../data/recipes';
import { TECHNIQUES } from '../data/techniques';
import type { InventoryItem, Person } from '../types';
import {
  checkRecipe, deductRecipe, fridgeMatch, hitsAvoid, learn, mergeGrocery, recipeAllergens, recipeCostPerServing,
  recipeMacros, scoreRecipe, shoppingFor, tasteScore, unitPrice
} from './core';

const byId = (id: string) => STARTER_RECIPES.find((r) => r.id === id)!;
const inv = (key: string, amount: number): InventoryItem => ({ id: key, key, name: key, amount, unit: INGREDIENTS[key].unit, loc: 'fridge', addedAt: 0 });

describe('recipe data', () => {
  it('only uses known ingredients and techniques', () => {
    for (const r of STARTER_RECIPES) {
      for (const l of r.ingredients) expect(INGREDIENTS[l.k], `${r.id}: ${l.k}`).toBeDefined();
      for (const s of r.steps) if (s.technique) expect(TECHNIQUES[s.technique], `${r.id}: ${s.technique}`).toBeDefined();
    }
  });
  it('has unique ids and covers every course', () => {
    expect(new Set(STARTER_RECIPES.map((r) => r.id)).size).toBe(STARTER_RECIPES.length);
    expect(new Set(STARTER_RECIPES.map((r) => r.course)).size).toBe(5);
  });
  it('gives plausible macros per serving', () => {
    for (const r of STARTER_RECIPES) {
      const m = recipeMacros(r);
      expect(m.kcal, r.id).toBeGreaterThan(30);
      expect(m.kcal, r.id).toBeLessThan(1100);
      // calories should roughly agree with 4/4/9 from the macros
      const calc = m.p * 4 + m.c * 4 + m.f * 9;
      expect(Math.abs(calc - m.kcal) / m.kcal, r.id).toBeLessThan(0.15);
    }
  });
});

describe('filters', () => {
  const ctx = (people: Person[], equipment: Record<string, boolean> = { Grill: false }) => ({ equipment, people, maxTimeMin: 120, maxCostPerServing: 20 });
  const me: Person = { id: 'me', name: 'Me', allergies: [], avoid: [], active: true, isMe: true };

  it('hides grill recipes when you have no grill', () => {
    const r = byId('carne-asada');
    expect(checkRecipe(r, ctx([me]), 1).ok).toBe(false);
    expect(checkRecipe(r, ctx([me], { Grill: true }), 1).ok).toBe(true);
  });
  it('catches hidden allergens like peanuts and fish sauce', () => {
    expect(recipeAllergens(byId('pad-thai'))).toEqual(expect.arrayContaining(['peanut', 'fish']));
    const alex: Person = { id: 'a', name: 'Alex', allergies: ['peanut'], avoid: [], active: true };
    expect(checkRecipe(byId('pad-thai'), ctx([me, alex]), 1).reasons.join()).toContain('Alex');
    expect(checkRecipe(byId('pad-thai'), ctx([me, { ...alex, active: false }]), 1).ok).toBe(true);
  });
  it('treats oyster sauce as shellfish', () => {
    expect(recipeAllergens(byId('beef-broccoli'))).toContain('shellfish');
  });
  it('matches avoid words against names and diet tags', () => {
    expect(hitsAvoid(byId('pork-gyoza'), 'pork')).toBe(true);
    expect(hitsAvoid(byId('chana-masala'), 'pork')).toBe(false);
    expect(hitsAvoid(byId('chicken-adobo'), 'vegetarian')).toBe(true);
    expect(hitsAvoid(byId('chana-masala'), 'vegetarian')).toBe(false);
    expect(hitsAvoid(byId('guacamole'), 'cilantro')).toBe(true);
    expect(hitsAvoid(byId('guacamole'), 'avocados')).toBe(true);
  });
});

describe('fridge', () => {
  it('ignores staples and counts what you have', () => {
    const r = byId('shakshuka');
    const empty = fridgeMatch(r, []);
    expect(empty.have).toBe(0);
    expect(empty.missing.find((m) => m.k === 'olive_oil')).toBeUndefined();
    const some = fridgeMatch(r, [inv('egg', 12), inv('canned_tomatoes', 800), inv('onion', 2)]);
    expect(some.have).toBe(3);
  });
  it('subtracts what a recipe used and reports what ran out', () => {
    const r = byId('chicken-adobo');
    const res = deductRecipe([inv('chicken_thigh', 700), inv('garlic', 10)], r);
    expect(res.inventory.find((x) => x.key === 'chicken_thigh')).toBeUndefined();
    expect(res.inventory.find((x) => x.key === 'garlic')!.amount).toBe(4);
    expect(res.ranOut).toContain('chicken_thigh');
  });
  it('builds a shopping list only for what is missing', () => {
    const list = shoppingFor(byId('shakshuka'), [inv('egg', 4)]);
    // 2 eggs short → buy a dozen; 10 g cilantro → one bunch
    expect(list.find((x) => x.key === 'egg')!.amount).toBe(12);
    expect(list.find((x) => x.key === 'cilantro')!.amount).toBe(60);
    expect(list.find((x) => x.key === 'salt')).toBeUndefined();
    // planning the same dish twice doesn't double a pack that already covers it
    const merged = mergeGrocery(mergeGrocery([], list), list);
    expect(merged.find((x) => x.key === 'egg')!.amount).toBe(12);
  });
});

describe('prices', () => {
  it('prefers receipt prices for the chosen store', () => {
    const points = [
      { id: 'p1', key: 'egg', name: 'Eggs', store: 'Aldi', unitPrice: 0.2, paid: 2.4, date: 2 },
      { id: 'p2', key: 'egg', name: 'Eggs', store: 'Fry’s', unitPrice: 0.35, paid: 4.2, date: 1 }
    ];
    expect(unitPrice(points, 'egg', 'Eggs', 'Aldi')).toEqual({ price: 0.2, source: 'this-store' });
    expect(unitPrice(points, 'egg', 'Eggs', 'Walmart').source).toBe('other-store');
    expect(unitPrice([], 'egg', 'Eggs').source).toBe('estimate');
  });
  it('costs recipes in a sane range', () => {
    for (const r of STARTER_RECIPES) {
      const c = recipeCostPerServing(r, []);
      expect(c, r.id).toBeGreaterThan(0.2);
      expect(c, r.id).toBeLessThan(8);
    }
  });
});

describe('taste learning and scoring', () => {
  it('likes push similar dishes up', () => {
    const adobo = byId('chicken-adobo');
    const w = learn(learn({}, adobo, 1), byId('sheet-pan-lemon-chicken'), 1);
    expect(tasteScore(w, byId('butter-chicken'))).toBeGreaterThan(tasteScore(w, byId('hummus')));
  });
  it('fridge mode ranks makeable dishes first', () => {
    const inventory = [inv('egg', 12), inv('canned_tomatoes', 800), inv('onion', 2), inv('bell_pepper', 2), inv('garlic', 10), inv('cumin', 50), inv('paprika', 50), inv('chili_flakes', 30), inv('cilantro', 30)];
    const base = { taste: {}, inventory, prices: [], remaining: { kcal: 1500, p: 80, c: 150, f: 50 }, goals: { kcal: 2200, p: 160, c: 220, f: 70, steps: 10000 }, mode: 'fridge' as const };
    const ranked = STARTER_RECIPES.map((r) => scoreRecipe(r, base)).sort((a, b) => b.score - a.score);
    expect(ranked[0].recipe.id).toBe('shakshuka');
  });
});

describe('why a dish is shown', () => {
  it('names the thing you actually liked', async () => {
    const { tasteReason } = await import('./core');
    const pad = byId('pad-thai');
    expect(tasteReason({ 'cuisine:Thai': 1 }, pad)).toBe('You’ve liked Thai dishes');
    expect(tasteReason({ 'tag:poultry': 1, 'cuisine:Thai': -0.2 }, pad)).toBe('You like chicken and turkey dishes');
    expect(tasteReason({ 'ing:rice_noodles': 2 }, pad)).toBe('You like dishes with rice noodles');
  });
});
