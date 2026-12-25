// Looks up a packaged food by barcode in Open Food Facts (free, open database), on the server.
import { cors, fail, json, requireMember } from '../_shared/auth.ts';

const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,quantity';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);
  const who = await requireMember(req);
  if (who instanceof Response) return who;

  let barcode = '';
  try { barcode = String((await req.json()).barcode ?? '').trim(); } catch { return fail('Invalid request', 400); }
  if (!/^\d{6,14}$/.test(barcode)) return fail('That doesn’t look like a barcode number.', 400);

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${FIELDS}`, {
      headers: { 'user-agent': 'Opus/0.3 (personal kitchen app)' },
      signal: AbortSignal.timeout(10_000)
    });
    if (res.status === 404) return json({ status: 0 });
    if (!res.ok) return fail(`The food database answered ${res.status}. Try again in a minute.`, 502);
    return json(await res.json());
  } catch {
    return fail('Couldn’t reach the food database. Try again, or snap the nutrition label instead.', 502);
  }
});
