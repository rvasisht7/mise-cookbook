// Forwards the app's Claude requests using the ANTHROPIC_API_KEY secret, so the key never lives on a phone.
import { cors, fail, requireMember } from '../_shared/auth.ts';

const MAX_BYTES = 8_000_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);
  const who = await requireMember(req);
  if (who instanceof Response) return who;

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return fail('The server has no ANTHROPIC_API_KEY secret yet. See the setup guide.', 500);

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return fail('That request is too large. Try fewer or smaller photos.', 413);
  let body: { model?: string; system?: unknown; messages?: unknown; max_tokens?: number };
  try { body = JSON.parse(raw); } catch { return fail('Invalid request', 400); }
  if (!Array.isArray(body.messages)) return fail('Invalid request', 400);

  const model = typeof body.model === 'string' && /^claude-[a-z0-9.-]{3,60}$/.test(body.model) ? body.model : 'claude-sonnet-5-5';
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, system: body.system, messages: body.messages, max_tokens: Math.min(Math.max(Number(body.max_tokens) || 1000, 16), 4000) })
  });
  return new Response(await res.text(), { status: res.status, headers: { ...cors, 'content-type': 'application/json' } });
});
