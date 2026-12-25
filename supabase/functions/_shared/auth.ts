import { createClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-opus-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

export const fail = (message: string, status: number) => json({ error: { message } }, status);

/** Newer projects provide SUPABASE_PUBLISHABLE_KEYS (JSON); older ones SUPABASE_ANON_KEY. */
export function publicKey(): string {
  const legacy = Deno.env.get('SUPABASE_ANON_KEY');
  if (legacy) return legacy;
  try { return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ?? ''; } catch { return ''; }
}

/** Only signed-in members of a household may use the server functions (and your Claude key). */
export async function requireMember(req: Request): Promise<{ userId: string; householdId: string } | Response> {
  const authorization = req.headers.get('Authorization');
  if (!authorization) return fail('Sign in first.', 401);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, publicKey(), { global: { headers: { Authorization: authorization } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail('Sign in first.', 401);
  const allowed = (Deno.env.get('ALLOWED_EMAILS') ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes((user.email ?? '').toLowerCase())) return fail('This account isn’t allowed to use the server.', 403);
  const { data: m } = await sb.from('members').select('household_id').eq('user_id', user.id).maybeSingle();
  if (!m) return fail('Join a household first.', 403);
  return { userId: user.id, householdId: m.household_id };
}
