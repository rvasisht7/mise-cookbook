import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Member } from '../types';
import type { DataBackend, Row } from './sync';

export interface Membership { householdId: string; householdName: string; inviteCode: string; displayName: string; members: Member[] }

export interface Backend extends DataBackend {
  name: 'supabase' | 'mock';
  getSession(): Promise<{ userId: string; email: string } | null>;
  signUp(email: string, password: string): Promise<{ needsConfirm: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  getMembership(): Promise<Membership | null>;
  createHousehold(name: string, displayName: string): Promise<void>;
  joinHousehold(code: string, displayName: string): Promise<void>;
  /** Calls a server function (claude, fetch-recipe) as the signed-in user. */
  invoke<T>(fn: string, body: unknown): Promise<T>;
  /** The web address of a server function, for things outside the app (the Apple Health Shortcut). */
  functionUrl(fn: string): string;
}

const env = import.meta.env as Record<string, string | undefined>;
let cached: Backend | null | undefined;

/** The configured server, or null when the app runs on one phone with no accounts. */
export function getBackend(): Backend | null {
  if (cached !== undefined) return cached;
  if (env.VITE_MOCK_SERVER) cached = mockBackend(env.VITE_MOCK_SERVER);
  else if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY) cached = supabaseBackend(createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
  else cached = null;
  return cached;
}

const friendly = (msg: string) =>
  /Invalid login credentials/i.test(msg) ? 'Wrong email or password.'
    : /already registered/i.test(msg) ? 'That email already has an account. Sign in instead.'
      : /Email not confirmed/i.test(msg) ? 'Check your email and tap the confirmation link first, then sign in.'
        : /Signups not allowed/i.test(msg) ? 'New sign-ups are turned off for this Mise.'
          : /Failed to fetch|NetworkError|Load failed/i.test(msg) ? 'Can’t reach the server. Check your connection.'
            : msg;

// ---------------------------------------------------------------------------
function supabaseBackend(sb: SupabaseClient): Backend {
  const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(friendly(r.error.message)); };
  const rows = <T,>(r: { data: unknown; error: { message: string } | null }): T => { check(r); return r.data as T; };
  return {
    name: 'supabase',
    async getSession() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { userId: u.id, email: u.email ?? '' } : null;
    },
    async signUp(email, password) {
      const r = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
      check(r);
      return { needsConfirm: !r.data.session };
    },
    async signIn(email, password) { check(await sb.auth.signInWithPassword({ email, password })); },
    async resetPassword(email) { check(await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })); },
    async signOut() { await sb.auth.signOut(); },
    async getMembership() {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return null;
      const res = await sb.from('members').select('household_id, display_name').eq('user_id', auth.user.id).maybeSingle();
      if (res.error) throw new Error(friendly(res.error.message));
      const me = res.data;
      if (!me) return null;
      const h = rows<{ id: string; name: string; invite_code: string }>(await sb.from('households').select('id, name, invite_code').eq('id', me.household_id).single());
      const all = rows<{ user_id: string; display_name: string }[]>(await sb.from('members').select('user_id, display_name').eq('household_id', me.household_id).order('joined_at'));
      return { householdId: h.id, householdName: h.name, inviteCode: h.invite_code, displayName: me.display_name, members: all.map((m) => ({ userId: m.user_id, name: m.display_name })) };
    },
    async createHousehold(name, displayName) { check(await sb.rpc('create_household', { p_name: name, p_display_name: displayName })); },
    async joinHousehold(code, displayName) { check(await sb.rpc('join_household', { p_code: code, p_display_name: displayName })); },
    async fetchAll(h) {
      const out: Row[] = [];
      for (let from = 0; ; from += 1000) {
        const page = rows<Row[]>(await sb.from('items').select('kind, id, owner, data, deleted, updated_at, updated_by').eq('household_id', h).range(from, from + 999));
        out.push(...page);
        if (page.length < 1000) return out;
      }
    },
    async upsert(h, rows) {
      check(await sb.from('items').upsert(rows.map((r) => ({ household_id: h, kind: r.kind, id: r.id, owner: r.owner, data: r.data, deleted: r.deleted })), { onConflict: 'household_id,kind,id' }));
    },
    subscribe(h, onRow, onReconnect) {
      let wasDown = false;
      const ch = sb.channel(`household-${h}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: `household_id=eq.${h}` }, (p) => { if (p.new && 'kind' in p.new) onRow(p.new as Row); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: `household_id=eq.${h}` }, () => onReconnect())
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') { if (wasDown) onReconnect(); wasDown = false; }
          else wasDown = true;
        });
      return () => { sb.removeChannel(ch); };
    },
    functionUrl: (fn) => `${env.VITE_SUPABASE_URL}/functions/v1/${fn}`,
    async invoke<T>(fn: string, body: unknown) {
      const { data, error } = await sb.functions.invoke(fn, { body: body as Record<string, unknown> });
      if (error) {
        let msg = error.message;
        try { const j = await (error as { context?: Response }).context?.json(); msg = j?.error?.message ?? j?.error ?? msg; } catch { /* keep message */ }
        throw new Error(friendly(String(msg)));
      }
      return data as T;
    }
  };
}

// ---------------------------------------------------------------------------
/** Talks to scripts/mock-server.mjs, used only for local testing without Supabase. */
function mockBackend(base: string): Backend {
  const tokenKey = 'mise-mock-token';
  const req = async <T>(path: string, body?: unknown): Promise<T> => {
    const res = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${localStorage.getItem(tokenKey) ?? ''}` },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error?.message ?? j?.error ?? `HTTP ${res.status}`);
    return j as T;
  };
  return {
    name: 'mock',
    async getSession() { return localStorage.getItem(tokenKey) ? req<{ userId: string; email: string } | null>('/me').catch(() => null) : null; },
    async signUp(email, password) { const r = await req<{ token: string }>('/signup', { email, password }); localStorage.setItem(tokenKey, r.token); return { needsConfirm: false }; },
    async signIn(email, password) { const r = await req<{ token: string }>('/signin', { email, password }); localStorage.setItem(tokenKey, r.token); },
    async resetPassword() { /* not needed for tests */ },
    async signOut() { localStorage.removeItem(tokenKey); },
    getMembership: () => req<Membership | null>('/membership'),
    async createHousehold(name, displayName) { await req('/household/create', { name, displayName }); },
    async joinHousehold(code, displayName) { await req('/household/join', { code, displayName }); },
    fetchAll: (h) => req<Row[]>(`/items?h=${h}`),
    async upsert(h, rows) { await req(`/items?h=${h}`, rows); },
    subscribe(h, onRow, onReconnect) {
      const es = new EventSource(`${base}/events?h=${h}&token=${localStorage.getItem(tokenKey)}`);
      es.addEventListener('row', (e) => onRow(JSON.parse((e as MessageEvent).data)));
      es.addEventListener('members', () => onReconnect());
      return () => es.close();
    },
    invoke: (fn, body) => req(`/fn/${fn}`, body),
    functionUrl: (fn) => `${base}/fn/${fn}`
  };
}
