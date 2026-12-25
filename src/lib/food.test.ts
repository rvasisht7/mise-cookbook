import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MealLog } from '../types';
import { lookupBarcode, parseOffProduct, recentMeals, scaleItem, slotFor, sumItems } from './food';

describe('reading packaged food labels (Open Food Facts)', () => {
  it('uses per-serving numbers when the label has them', () => {
    const f = parseOffProduct({ status: 1, product: { product_name: 'Protein Bar', brands: 'Quest, Simply Good', serving_size: '1 bar (60 g)', serving_quantity: 60, nutriments: { 'energy-kcal_serving': 190, proteins_serving: 21, carbohydrates_serving: 22, fat_serving: 8, 'energy-kcal_100g': 317, proteins_100g: 35, carbohydrates_100g: 36.7, fat_100g: 13.3 } } }, '888849000012')!;
    expect(f.name).toBe('Quest Protein Bar');
    expect(f.servingLabel).toBe('1 bar (60 g)');
    expect(f.macros).toEqual({ kcal: 190, p: 21, c: 22, f: 8 });
    expect(f.per100g?.kcal).toBe(317);
    expect(f.confidence).toBe('high');
  });
  it('works out a serving from per-100 g numbers and kJ-only energy', () => {
    const f = parseOffProduct({ status: 1, product: { product_name: 'Greek Yogurt', serving_quantity: '170', nutriments: { 'energy-kj_100g': 247, proteins_100g: 10, carbohydrates_100g: 3.6, fat_100g: 0.4 } } }, '123456789012')!;
    expect(f.servingLabel).toBe('170 g');
    expect(f.macros.kcal).toBe(100); // 247 kJ = 59 kcal per 100 g → 100 kcal per 170 g
    expect(f.macros.p).toBe(17);
  });
  it('falls back to 100 g when there is no serving size', () => {
    const f = parseOffProduct({ status: 1, product: { product_name: 'Oats', nutriments: { 'energy-kcal_100g': 379, proteins_100g: 13 } } }, '1111111')!;
    expect(f.servingLabel).toBe('100 g');
    expect(f.servingGrams).toBe(100);
  });
  it('returns nothing when the product or its nutrition is missing', () => {
    expect(parseOffProduct({ status: 0 }, '1')).toBeNull();
    expect(parseOffProduct({ status: 1, product: { product_name: 'Mystery', nutriments: {} } }, '1')).toBeNull();
    expect(parseOffProduct({ status: 1, product: { nutriments: { 'energy-kcal_100g': 100 } } }, '1')).toBeNull();
  });
});

describe('barcode lookup', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('retries a 12-digit UPC as a 13-digit EAN', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      const found = url.includes('/0012345678905.json');
      return { json: async () => (found ? { status: 1, product: { product_name: 'Chips', nutriments: { 'energy-kcal_100g': 500 } } } : { status: 0 }) };
    });
    const f = await lookupBarcode('012345678905');
    expect(calls).toHaveLength(2);
    expect(f?.name).toBe('Chips');
    expect(f?.barcode).toBe('012345678905');
  });
  it('rejects things that are not barcodes', async () => {
    await expect(lookupBarcode('abc')).rejects.toThrow('barcode');
  });
});

describe('meal helpers', () => {
  it('guesses the meal from the time of day', () => {
    const at = (h: number) => new Date(2026, 11, 20, h, 0);
    expect(slotFor(at(8))).toBe('Breakfast');
    expect(slotFor(at(12))).toBe('Lunch');
    expect(slotFor(at(16))).toBe('Snack');
    expect(slotFor(at(19))).toBe('Dinner');
    expect(slotFor(at(23))).toBe('Snack');
  });
  it('scales one part of a meal and adds parts up', () => {
    const rice = { name: 'rice', grams: 200, macros: { kcal: 260, p: 5, c: 57, f: 0.5 } };
    const half = scaleItem(rice, 0.5);
    expect(half.grams).toBe(100);
    expect(half.macros.kcal).toBe(130);
    expect(sumItems([rice, half]).kcal).toBe(390);
  });
  it('lists recent meals once each, newest first', () => {
    const m = (id: string, name: string, at: number, kcal = 300): MealLog => ({ id, date: '2026-12-20', name, servings: 1, macros: { kcal, p: 1, c: 1, f: 1 }, at });
    const r = recentMeals([m('1', 'Oats', 1), m('2', 'Burrito bowl', 3), m('3', 'Oats', 5), m('4', 'Oats', 6, 450)]);
    expect(r.map((x) => x.id)).toEqual(['4', '3', '2']);
  });
});
