// Pure helpers for reading recipe pages. No Deno or browser APIs, so the app's tests can import them too.

export interface PageRecipe {
  name?: string;
  description?: string;
  ingredients: string[];
  instructions: string[];
  yield?: string;
  totalTime?: string;
  cuisine?: string;
  category?: string;
}

export interface PageResult {
  url: string;
  site: string;
  social: boolean;
  title?: string;
  description?: string;
  image?: string;
  recipe?: PageRecipe;
  text?: string;
}

const PRIVATE_HOST = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:|\[?fe80:)/i;

/** Only public http(s) pages; never the server's own network. */
export function checkUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new Error('That doesn’t look like a link.'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Only web links (http or https) can be imported.');
  const host = u.hostname.toLowerCase();
  if (PRIVATE_HOST.test(host) || host.endsWith('.local') || host.endsWith('.internal') || !host.includes('.')) throw new Error('That link can’t be imported.');
  return u;
}

export const isSocial = (u: URL) => /(^|\.)(instagram\.com|instagr\.am|tiktok\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be|pinterest\.com|pin\.it)$/i.test(u.hostname);

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

const clean = (s: unknown) => (typeof s === 'string' ? decodeEntities(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : '');

function meta(html: string, name: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  if (!tag) return undefined;
  const v = tag.match(/content=["']([^"']*)["']/i)?.[1] ?? tag.match(/content="([^"]*)"/i)?.[1];
  return v ? decodeEntities(v).trim() : undefined;
}

function isRecipe(node: unknown): node is Record<string, unknown> {
  if (!node || typeof node !== 'object') return false;
  const t = (node as Record<string, unknown>)['@type'];
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'));
}

function findRecipeNode(node: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node)) { for (const n of node) { const f = findRecipeNode(n); if (f) return f; } return undefined; }
  if (!node || typeof node !== 'object') return undefined;
  if (isRecipe(node)) return node;
  const o = node as Record<string, unknown>;
  return findRecipeNode(o['@graph']) ?? findRecipeNode(o.mainEntity) ?? findRecipeNode(o.mainEntityOfPage);
}

function flattenInstructions(x: unknown): string[] {
  if (!x) return [];
  if (typeof x === 'string') return x.split(/\n+|(?<=\.)\s{2,}/).map(clean).filter(Boolean);
  if (Array.isArray(x)) return x.flatMap(flattenInstructions);
  if (typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (o.itemListElement) {
      const head = o['@type'] === 'HowToSection' && o.name ? [`— ${clean(o.name)} —`] : [];
      return [...head, ...flattenInstructions(o.itemListElement)];
    }
    return [clean(o.text ?? o.name)].filter(Boolean);
  }
  return [];
}

const first = (x: unknown) => clean(Array.isArray(x) ? x[0] : x) || undefined;

/** The structured recipe most recipe sites embed for Google (schema.org JSON-LD). */
export function extractJsonLdRecipe(html: string): PageRecipe | undefined {
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const b of blocks) {
    const raw = b[1].replace(/^\s*<!--|-->\s*$/g, '').replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, '').trim();
    let json: unknown;
    try { json = JSON.parse(raw); } catch { try { json = JSON.parse(raw.replace(/[\u0000-\u001F]+/g, ' ')); } catch { continue; } }
    const r = findRecipeNode(json);
    if (!r) continue;
    const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : []).map(clean).filter(Boolean);
    const instructions = flattenInstructions(r.recipeInstructions);
    if (!ingredients.length && !instructions.length) continue;
    return {
      name: clean(r.name) || undefined,
      description: clean(r.description) || undefined,
      ingredients,
      instructions,
      yield: first(r.recipeYield),
      totalTime: clean(r.totalTime) || clean(r.cookTime) || undefined,
      cuisine: first(r.recipeCuisine),
      category: first(r.recipeCategory)
    };
  }
  return undefined;
}

/** Readable text of a page, without scripts, styles and menus. */
export function extractText(html: string, max = 15000): string {
  const body = html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|h[1-6]|div|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(body).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, max);
}

/** Instagram puts "123 likes, 4 comments - user on Date: "caption"" in its preview text. Keep the caption. */
export function cleanSocialCaption(s: string | undefined): string | undefined {
  if (!s) return s;
  const m = s.match(/^[\d.,KkMm]+\s+likes?,\s*[\d.,KkMm]+\s+comments?\s*-\s*[^:]+:\s*["“]?([\s\S]*?)["”]?\.?\s*$/);
  return (m ? m[1] : s).trim();
}

export function parsePage(url: URL, html: string): PageResult {
  const social = isSocial(url);
  const title = meta(html, 'og:title') ?? clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
  const description = cleanSocialCaption(meta(html, 'og:description') ?? meta(html, 'description'));
  const image = meta(html, 'og:image');
  const recipe = extractJsonLdRecipe(html);
  const out: PageResult = { url: url.toString(), site: url.hostname.replace(/^www\./, ''), social, title: title || undefined, description, image };
  if (recipe) out.recipe = recipe;
  else if (!social) out.text = extractText(html);
  return out;
}
