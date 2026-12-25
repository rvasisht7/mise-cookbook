import { ingredientKeyList, INGREDIENTS } from '../data/ingredients';
import type { Allergen, Confidence, Course, FoodItem, Recipe, RecipeStep } from '../types';
import { getBackend } from './backend';
import { useStore } from './store';
import { uid } from './core';
import type { PageResult } from '../../supabase/functions/_shared/page.ts';

export class AiNotConfigured extends Error {
  constructor() { super('Add your Claude API key (or a proxy URL) in Settings to use this.'); }
}

type Block =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg'; data: string } };

/** Claude works through your household's server once signed in, or with a key pasted on this phone otherwise. */
export function aiReady(): boolean {
  const st = useStore.getState();
  if (getBackend()) return !!st.account;
  return Boolean(st.settings.apiKey || st.settings.proxyUrl);
}

/** Calls the Messages API, directly with your key or through your proxy. Returns the text reply. */
export async function askClaude(system: string, content: Block[], maxTokens = 1500): Promise<string> {
  const { apiKey, proxyUrl, proxyToken, model } = useStore.getState().settings;
  const payload = { model: model || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content }] };
  const backend = getBackend();
  if (backend) {
    if (!useStore.getState().account) throw new Error('Sign in to use this.');
    const data = await backend.invoke<{ content?: { type: string; text?: string }[]; error?: { message?: string } }>('claude', payload);
    if (data?.error) throw new Error(data.error.message ?? 'Claude request failed');
    return (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n');
  }
  if (!apiKey && !proxyUrl) throw new AiNotConfigured();
  const body = JSON.stringify(payload);
  const res = proxyUrl
    ? await fetch(proxyUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mise-token': proxyToken }, body })
    : await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          // allowed because the key belongs to you and stays on your device
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body
      });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message ?? `Request failed (${res.status})`;
    throw new Error(res.status === 401 ? 'Claude rejected the API key. Check it in Settings.' : msg);
  }
  return (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n');
}

/** Pulls the first JSON object out of a reply. */
export function parseJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('Claude didn’t return the expected format. Try again.');
  return JSON.parse(raw.slice(start, end + 1)) as T;
}

const img = (data: string): Block => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } });
const JSON_ONLY = 'Reply with a single JSON object and nothing else.';

// ---------- camera check on a cooking step ----------
export interface StepCheck { verdict: 'good' | 'adjust' | 'unsure'; message: string }

export async function checkStep(photo: string, recipe: Recipe, step: RecipeStep): Promise<StepCheck> {
  const text = await askClaude(
    `You are a calm, encouraging cooking coach looking at a photo of a home cook's pan or cutting board. Judge only what is visible (color, browning, size, texture, thickness). Never claim food is safe to eat or fully cooked inside: internal doneness needs a thermometer. Keep the message to 1–2 short sentences with one concrete next action. ${JSON_ONLY} Shape: {"verdict":"good"|"adjust"|"unsure","message":string}`,
    [img(photo), { type: 'text', text: `Recipe: ${recipe.name}\nStep: ${step.title}: ${step.text}\nWhat good looks like: ${step.check ?? 'not specified'}\nHow does it look?` }],
    300
  );
  return parseJson<StepCheck>(text);
}

// ---------- grocery photo check ----------
export interface GroceryCheck {
  found: { name: string; amountGuess?: string }[];
  missing: string[];
  extras: { name: string; key?: string }[];
}

export async function checkGroceries(photo: string, list: string[]): Promise<GroceryCheck> {
  const text = await askClaude(
    `You compare a photo of groceries (cart, bags or counter) with a shopping list. Be honest about what you can't see; if an item could be hidden in a bag, still list it as missing so the user can confirm. Amounts are rough guesses. ${JSON_ONLY} Shape: {"found":[{"name": list item exactly as written,"amountGuess": string}],"missing":[list items exactly as written],"extras":[{"name": string,"key": matching ingredient key or omit}]}. Ingredient keys:\n${ingredientKeyList()}`,
    [img(photo), { type: 'text', text: `Shopping list:\n${list.map((l) => '- ' + l).join('\n')}` }],
    900
  );
  return parseJson<GroceryCheck>(text);
}

// ---------- fridge snapshot ----------
export interface FridgeSnap { seen: { name: string; key?: string; amount: number; unit: 'g' | 'piece' }[]; notSeen: string[] }

export async function snapFridge(photo: string, tracked: string[]): Promise<FridgeSnap> {
  const text = await askClaude(
    `You look at a photo of a fridge or pantry shelf and list the food you can identify, with a rough amount in grams or pieces. Then list which of the tracked items you cannot see (they may be hidden, so this is only a hint). Map items to ingredient keys when they clearly match. ${JSON_ONLY} Shape: {"seen":[{"name":string,"key":string or omit,"amount":number,"unit":"g"|"piece"}],"notSeen":[tracked item names exactly as written]}. Ingredient keys (with their unit):\n${ingredientKeyList()}`,
    [img(photo), { type: 'text', text: `Tracked items:\n${tracked.map((t) => '- ' + t).join('\n') || '(none yet)'}` }],
    1200
  );
  return parseJson<FridgeSnap>(text);
}

// ---------- receipt scan ----------
export interface ReceiptScan {
  store?: string;
  items: { name: string; key?: string; paid: number; amount: number; unit: 'g' | 'piece' }[];
}

export async function scanReceipt(photo: string, stores: string[]): Promise<ReceiptScan> {
  const text = await askClaude(
    `You read a grocery receipt photo. For each food line, return what was paid (after any discount on that line), the quantity converted to grams (weight items, 1 lb = 454 g, 1 oz = 28 g, a gallon of milk = 3900 g) or pieces (for items counted in pieces), and the matching ingredient key if one clearly fits. Skip non-food lines, taxes and totals. If the store name matches one of the known stores, use that exact spelling. ${JSON_ONLY} Shape: {"store":string,"items":[{"name":string,"key":string or omit,"paid":number,"amount":number,"unit":"g"|"piece"}]}. Known stores: ${stores.join(', ')}. Ingredient keys (with their unit):\n${ingredientKeyList()}`,
    [img(photo), { type: 'text', text: 'Read this receipt.' }],
    2000
  );
  const out = parseJson<ReceiptScan>(text);
  // make sure units agree with the ingredient table
  out.items = out.items.filter((i) => i.paid > 0 && i.amount > 0).map((i) => {
    const info = i.key ? INGREDIENTS[i.key] : undefined;
    if (i.key && !info) return { ...i, key: undefined };
    if (info && info.unit !== i.unit) {
      const g = info.gPerPiece ?? 0;
      if (info.unit === 'piece' && g) return { ...i, unit: 'piece', amount: Math.max(1, Math.round(i.amount / g)) };
      if (info.unit === 'g' && g) return { ...i, unit: 'g', amount: i.amount * g };
    }
    return i;
  });
  return out;
}

// ---------- recipe import from pasted text ----------
interface ImportedRecipe {
  error?: string;
  aiFilled?: boolean;
  name: string; cuisine: string; course: Course; servings: number; timeMin: number; difficulty: 1 | 2 | 3;
  equipment: string[];
  ingredients: { key?: string; amount: number; text: string; optional?: boolean; custom?: { name: string; kcal: number; p: number; c: number; f: number; allergens?: Allergen[]; tags?: string[] } }[];
  steps: RecipeStep[];
  blurb?: string;
}

export interface ImportSource { text?: string; images?: string[]; sourceNote?: string; social?: boolean }

export async function importRecipe(pasted: string, sourceNote?: string): Promise<Recipe> {
  return importFrom({ text: pasted, sourceNote });
}

/** Turns any mix of text (a page, a caption, notes) and images (screenshots, video frames) into a recipe. */
export async function importFrom(src: ImportSource): Promise<Recipe> {
  const content: Block[] = [...(src.images ?? []).slice(0, 8).map(img)];
  content.push({ type: 'text', text: (src.text ?? '').slice(0, 14000) || '(no text, only the images above)' });
  const text = await askClaude(
    `You turn a recipe source into structured data for a cookbook app. The source may be a recipe page, a social media caption, screenshots or frames from a cooking video, or rough notes. Keep the cook's quantities. If the source does not give a usable ingredient list with amounts (common for short videos), write a complete, realistic, tasty home-cook recipe for the dish it shows: keep every ingredient, step and detail the source does show, fill in the rest, and set "aiFilled": true. If you can't tell what dish it is, reply {"error": "short reason"}. ${src.social ? 'This came from a social media post.' : ''} For each ingredient, use a matching ingredient key when one fits and give the amount in THAT key's unit (grams or pieces). If nothing fits, omit key and give "custom" with the name and approximate nutrition per 100 g (kcal, protein p, carbs c, fat f) plus any allergens from [peanut, tree_nut, dairy, egg, soy, gluten, fish, shellfish, sesame] and diet tags from [meat, poultry, beef, pork, seafood, fish, shellfish]; in that case amount is in grams. Rewrite steps as short, clear instructions; add "timerMin" when a step waits, "technique" from [sear, saute, simmer, deglaze, mince, dice, bloom, rest, rice, potsticker, fold, emulsify] when it fits, "check" describing what the result should look like, and "safety" with a USDA safe internal temperature for any meat, poultry or fish. equipment must use only: Stovetop, Oven, Microwave, Blender, Air fryer, Rice cooker, Grill, Instant Pot, Slow cooker, Stand mixer. course is one of Mains, Sides, Apps, Desserts, Breakfast. ${JSON_ONLY} Shape: {"name","cuisine","course","servings","timeMin","difficulty":1|2|3,"equipment":[],"blurb","aiFilled":boolean,"ingredients":[{"key","amount","text","optional","custom"}],"steps":[{"title","text","timerMin","technique","check","safety"}]}. Use a common cuisine name (e.g. Mexican, Italian, Korean, Indian, American). Ingredient keys (with their unit):\n${ingredientKeyList()}`,
    content,
    4000
  );
  const r = parseJson<ImportedRecipe>(text);
  if (r.error || !r.name || !r.ingredients?.length) throw new Error(r.error ? `Couldn’t make a recipe from that: ${r.error}` : 'Couldn’t find a recipe there. Try screenshots or paste the caption.');
  const sourceNote = src.sourceNote;
  const palette = ['#3B2A1E', '#8E2B1C', '#2F4A5C', '#4A651C', '#7A4E0A', '#6A3F9E', '#2E3A2A', '#9A5B13'];
  return {
    id: 'my-' + uid(),
    name: r.name,
    cuisine: r.cuisine || 'Home',
    course: (['Mains', 'Sides', 'Apps', 'Desserts', 'Breakfast'] as Course[]).includes(r.course) ? r.course : 'Mains',
    servings: Math.max(1, r.servings || 2),
    timeMin: Math.max(1, r.timeMin || 30),
    difficulty: r.difficulty || 2,
    equipment: r.equipment ?? [],
    blurb: r.blurb,
    color: palette[Math.floor(Math.random() * palette.length)],
    source: r.aiFilled ? 'ai' : 'imported',
    sourceNote: r.aiFilled ? `${sourceNote ? sourceNote + ' · ' : ''}ingredients and amounts written by Claude` : sourceNote,
    ingredients: r.ingredients.map((l) => {
      if (l.key && INGREDIENTS[l.key]) return { k: l.key, amt: l.amount, text: l.text, ...(l.optional ? { optional: true } : {}) };
      const name = l.custom?.name ?? l.text;
      return { k: 'custom:' + name.toLowerCase().replace(/\W+/g, '-'), amt: l.amount, text: l.text, ...(l.optional ? { optional: true } : {}), custom: l.custom ?? { name, kcal: 0, p: 0, c: 0, f: 0 } };
    }),
    steps: r.steps
  };
}


// ---------- import from a link (needs the server, which reads the page for us) ----------
export function linkImportAvailable(): boolean {
  return !!getBackend();
}

export async function importFromLink(url: string): Promise<Recipe> {
  const backend = getBackend();
  if (!backend) throw new Error('Importing from a link needs the Opus server. Use screenshots or paste the text instead.');
  const page = await backend.invoke<PageResult>('fetch-recipe', { url });
  const parts: string[] = [`Source: ${page.site}`];
  if (page.title) parts.push(`Title: ${page.title}`);
  if (page.description) parts.push(`${page.social ? 'Caption' : 'Description'}: ${page.description}`);
  if (page.recipe) {
    const r = page.recipe;
    parts.push(`Recipe name: ${r.name ?? ''}`, `Serves: ${r.yield ?? 'not given'}`, `Total time: ${r.totalTime ?? 'not given'}`, `Cuisine: ${r.cuisine ?? 'not given'}`,
      'Ingredients:', ...r.ingredients.map((x) => '- ' + x), 'Instructions:', ...r.instructions.map((x, i) => `${i + 1}. ${x}`));
  } else if (page.text) parts.push('Page text:', page.text);
  if (!page.recipe && !page.description && !page.text) {
    throw new Error(page.social ? 'That post didn’t share its caption with us (it may be private). Add screenshots or a screen recording instead.' : 'Couldn’t read anything from that page.');
  }
  return importFrom({ text: parts.join('\n'), sourceNote: url, social: page.social });
}

// ---------- food logging ----------
export interface FoodEstimate { title: string; items: FoodItem[]; confidence: Confidence; basis: string; servingLabel?: string }

type EstimateInput =
  | { kind: 'photo'; photo: string; note?: string; place?: string }
  | { kind: 'restaurant'; place: string; order: string; photo?: string }
  | { kind: 'label'; photo: string; name?: string }
  | { kind: 'describe'; text: string };

const ESTIMATOR = `You are a careful, practical nutrition estimator for a calorie-tracking app used by people trying to lose weight. Be accurate, not optimistic: restaurant and home portions are usually bigger than people think, and cooking oil, butter, dressings and sauces add real calories, so include them as their own items. Split the meal into its parts (e.g. "white rice, 1 cup", "grilled chicken, 4 oz", "cooking oil, 1 tbsp") so each part's portion can be adjusted. Give grams for each part when it makes sense. Never comment on whether the food is healthy.`;

/** Estimates calories and macros from a plate photo, a restaurant order, a nutrition label photo or a description. */
export async function estimateFood(input: EstimateInput): Promise<FoodEstimate> {
  const shape = `${JSON_ONLY} Shape: {"title": short name for the meal, "items":[{"name": string, "grams": number or omit, "kcal": number, "p": grams protein, "c": grams carbs, "f": grams fat}], "confidence": "high"|"medium"|"low", "basis": one short sentence on where the numbers come from${input.kind === 'label' ? ', "servingLabel": the serving size printed on the label' : ''}}. If there's no food to estimate, reply {"error": "short reason"}.`;
  let system = ESTIMATOR + ' ' + shape;
  const content: Block[] = [];
  if (input.kind === 'photo') {
    content.push(img(input.photo), { type: 'text', text: `Estimate what's on this plate.${input.place ? ` It's from ${input.place}; use that place's published nutrition if you know it.` : ''}${input.note ? ` Notes from the eater: ${input.note}` : ''} Use visible cues (plate, utensils, hands) to judge portion sizes. Confidence is usually medium for photos.` });
  } else if (input.kind === 'restaurant') {
    if (input.photo) content.push(img(input.photo));
    content.push({ type: 'text', text: `Restaurant: ${input.place}\nOrdered: ${input.order}\nIf this is a chain whose published nutrition you know for these items, use those numbers, set confidence "high" and say so in basis (e.g. "Chipotle's published nutrition"). Otherwise estimate a typical restaurant portion, set confidence "medium" or "low", and say it's an estimate. List each component the person ordered as its own item.` });
  } else if (input.kind === 'label') {
    system = `You read nutrition facts labels exactly. Copy the numbers for ONE serving as printed (calories, protein, total carbohydrate, total fat). Don't estimate. If a number isn't readable, say so in basis and set confidence "low". ${shape}`;
    content.push(img(input.photo), { type: 'text', text: `Read this nutrition label.${input.name ? ` The product is ${input.name}.` : ''} Return one item named after the product with grams = the serving size in grams if printed.` });
  } else {
    content.push({ type: 'text', text: `Estimate this meal: ${input.text}` });
  }
  const raw = parseJson<{ error?: string; title: string; items: { name: string; grams?: number; kcal: number; p: number; c: number; f: number }[]; confidence: Confidence; basis: string; servingLabel?: string }>(await askClaude(system, content, 1200));
  if (raw.error || !raw.items?.length) throw new Error(raw.error ? `Couldn’t estimate that: ${raw.error}` : 'Couldn’t find any food to estimate.');
  const conf: Confidence = ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'medium';
  return {
    title: raw.title || raw.items[0].name,
    items: raw.items.map((i) => ({ name: i.name, grams: i.grams && i.grams > 0 ? Math.round(i.grams) : undefined, macros: { kcal: Math.max(0, +i.kcal || 0), p: Math.max(0, +i.p || 0), c: Math.max(0, +i.c || 0), f: Math.max(0, +i.f || 0) } })),
    confidence: input.kind === 'label' && conf !== 'low' ? 'high' : conf,
    basis: raw.basis || (input.kind === 'label' ? 'Read from the nutrition label' : 'Estimated by Claude'),
    servingLabel: raw.servingLabel
  };
}
