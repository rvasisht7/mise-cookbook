// Apple Health → Opus. The iPhone Shortcut posts today's steps, Apple Watch calories and weight
// here with the person's private Opus health key. The app also uses it to make or remove that key.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, fail, json, publicKey, requireMember } from '../_shared/auth.ts';
import { cleanHealthDay } from '../_shared/health.ts';

const url = () => Deno.env.get('SUPABASE_URL')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail('Send JSON (in Shortcuts: Request Body → JSON).', 400); }
  if (!body || typeof body !== 'object') return fail('Send JSON.', 400);

  // From the app: make a new key, or turn sync off.
  if (body.action === 'token' || body.action === 'revoke') {
    const who = await requireMember(req);
    if (who instanceof Response) return who;
    const sb = createClient(url(), publicKey(), { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
    const { data, error } = await sb.rpc(body.action === 'token' ? 'create_health_token' : 'revoke_health_token');
    if (error) return fail(error.message, 400);
    return json(body.action === 'token' ? { token: data } : { ok: true });
  }

  // From the Shortcut: save today's numbers.
  const token = (req.headers.get('x-opus-token') ?? String(body.token ?? '')).trim();
  if (!token.startsWith('opus_')) return fail('Missing your Opus health key. Add it as the x-opus-token header.', 401);
  const day = cleanHealthDay(body);
  if (typeof day === 'string') return fail(day, 400);

  const sb = createClient(url(), publicKey());
  const { error } = await sb.rpc('health_ingest', { p_token: token, p_day: day });
  if (error) return fail(/Unknown/.test(error.message) ? 'That Opus health key isn’t valid anymore. Make a new one in Opus → Settings → Apple Health.' : error.message, /Unknown/.test(error.message) ? 401 : 400);

  const parts = [day.steps !== undefined && `${day.steps.toLocaleString('en-US')} steps`, day.activeKcal !== undefined && `${day.activeKcal} active kcal`, day.weightLb !== undefined && `${day.weightLb} lb`].filter(Boolean);
  return json({ ok: true, message: `Opus updated: ${parts.join(', ')}`, saved: day });
});
