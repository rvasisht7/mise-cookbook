// Reads a recipe page (or an Instagram/TikTok post's caption) on the server, where browsers' cross-site limits don't apply.
import { cors, fail, json, requireMember } from '../_shared/auth.ts';
import { checkUrl, isSocial, parsePage } from '../_shared/page.ts';

const MAX_HTML = 3_000_000;
const BROWSER_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
// social sites give link-preview bots the caption without a login wall
const PREVIEW_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

async function get(url: URL, ua: string): Promise<{ html: string; finalUrl: URL }> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    const res = await fetch(current, { headers: { 'user-agent': ua, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-US,en;q=0.9' }, redirect: 'manual', signal: AbortSignal.timeout(12_000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = checkUrl(new URL(res.headers.get('location')!, current).toString()); // re-check every redirect
      continue;
    }
    if (!res.ok) throw new Error(`The site answered ${res.status}.`);
    const reader = res.body!.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      chunks.push(value);
      if (size > MAX_HTML) { await reader.cancel(); break; }
    }
    const buf = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) { buf.set(c.subarray(0, Math.min(c.length, size - o)), o); o += c.length; if (o >= size) break; }
    return { html: new TextDecoder().decode(buf), finalUrl: current };
  }
  throw new Error('Too many redirects.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);
  const who = await requireMember(req);
  if (who instanceof Response) return who;

  let url: URL;
  try { url = checkUrl(String((await req.json()).url ?? '')); } catch (e) { return fail((e as Error).message, 400); }
  try {
    const { html, finalUrl } = await get(url, isSocial(url) ? PREVIEW_UA : BROWSER_UA);
    return json(parsePage(finalUrl, html));
  } catch (e) {
    return fail(`Couldn’t open that page. ${(e as Error).message}`, 502);
  }
});
