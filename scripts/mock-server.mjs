// Local stand-in for Supabase, for testing two phones on one computer without an account.
// Run: node scripts/mock-server.mjs   then build/run the app with VITE_MOCK_SERVER=http://localhost:8787
// Same rules as the real database: shared rows for the kitchen, personal rows only writable by their owner.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 8787);
const users = new Map(); // email -> { id, email, password, token }
const byToken = new Map();
const households = new Map(); // id -> { id, name, invite_code }
const members = []; // { household_id, user_id, display_name }
const items = new Map(); // household -> Map(kind/id -> row)
const streams = new Map(); // household -> Set(res)

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization' });
  res.end(JSON.stringify(body));
};
const body = (req) => new Promise((resolve) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => resolve(d ? JSON.parse(d) : {})); });
const membership = (uid) => members.find((m) => m.user_id === uid);
const broadcast = (h, event, data) => { for (const r of streams.get(h) ?? []) r.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };

const claudeReply = (system, content) => {
  const text = (content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  if (system.includes('cooking coach')) return { verdict: 'good', message: 'Deep golden crust on every piece. Flip them.' };
  if (system.includes('recipe source')) {
    if (text.includes('garlic butter noodles')) return {
      name: 'Garlic Butter Noodles', cuisine: 'Asian Fusion', course: 'Mains', servings: 2, timeMin: 15, difficulty: 1, equipment: ['Stovetop'], aiFilled: true, blurb: 'From a reel.',
      ingredients: [{ key: 'spaghetti', amount: 200, text: '7 oz noodles or spaghetti' }, { key: 'butter', amount: 42, text: '3 tbsp butter' }, { key: 'garlic', amount: 6, text: '6 cloves garlic' }, { key: 'soy_sauce', amount: 30, text: '2 tbsp soy sauce' }, { key: 'honey', amount: 7, text: '1 tsp honey' }, { key: 'green_onion', amount: 2, text: '2 green onions' }],
      steps: [{ title: 'Boil the noodles', text: 'Cook noodles 1 minute short of the package time. Save ½ cup water.', timerMin: 8 }, { title: 'Garlic butter', text: 'Melt butter, sizzle garlic 1 minute, add soy and honey.', technique: 'saute' }, { title: 'Toss', text: 'Toss noodles with sauce and splash of water until glossy.', technique: 'emulsify' }]
    };
    return { error: 'no dish found' };
  }
  return null;
};

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const url = new URL(req.url, 'http://x');
  const token = (req.headers.authorization ?? '').replace('Bearer ', '') || url.searchParams.get('token');
  const me = byToken.get(token);
  const p = url.pathname;
  try {
    if (p === '/signup' || p === '/signin') {
      const { email, password } = await body(req);
      let u = users.get(email);
      if (p === '/signup') { if (u) return send(res, 400, { error: { message: 'That email already has an account. Sign in instead.' } }); u = { id: randomUUID(), email, password, token: randomUUID() }; users.set(email, u); byToken.set(u.token, u); }
      else if (!u || u.password !== password) return send(res, 400, { error: { message: 'Wrong email or password.' } });
      return send(res, 200, { token: u.token });
    }
    if (!me) return send(res, 401, { error: { message: 'Sign in first.' } });
    if (p === '/me') return send(res, 200, { userId: me.id, email: me.email });
    if (p === '/membership') {
      const m = membership(me.id);
      if (!m) return send(res, 200, null);
      const h = households.get(m.household_id);
      return send(res, 200, { householdId: h.id, householdName: h.name, inviteCode: h.invite_code, displayName: m.display_name, members: members.filter((x) => x.household_id === h.id).map((x) => ({ userId: x.user_id, name: x.display_name })) });
    }
    if (p === '/household/create' || p === '/household/join') {
      const b = await body(req);
      if (membership(me.id)) return send(res, 400, { error: { message: 'You are already in a household' } });
      let h;
      if (p.endsWith('create')) { h = { id: randomUUID(), name: b.name, invite_code: randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase() }; households.set(h.id, h); }
      else { h = [...households.values()].find((x) => x.invite_code === String(b.code).trim().toUpperCase()); if (!h) return send(res, 400, { error: { message: 'No household has that invite code' } }); }
      members.push({ household_id: h.id, user_id: me.id, display_name: b.displayName });
      broadcast(h.id, 'members', {});
      return send(res, 200, {});
    }
    const h = url.searchParams.get('h');
    if (p === '/items' || p === '/events') {
      if (!h || membership(me.id)?.household_id !== h) return send(res, 403, { error: { message: 'not a member' } });
      const map = items.get(h) ?? new Map(); items.set(h, map);
      if (p === '/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'access-control-allow-origin': '*' });
        res.write(': hi\n\n');
        const set = streams.get(h) ?? new Set(); set.add(res); streams.set(h, set);
        req.on('close', () => set.delete(res));
        return;
      }
      if (req.method === 'GET') return send(res, 200, [...map.values()]);
      const rows = await body(req);
      for (const r of rows) {
        const k = `${r.kind}/${r.id}`;
        const prev = map.get(k);
        if ((r.owner && r.owner !== me.id) || (prev?.owner && prev.owner !== me.id)) return send(res, 403, { error: { message: 'row-level security' } });
        const saved = { ...r, owner: prev ? prev.owner : r.owner, updated_by: me.id, updated_at: new Date().toISOString() };
        map.set(k, saved);
        broadcast(h, 'row', saved);
      }
      return send(res, 200, {});
    }
    if (p === '/fn/claude') {
      const b = await body(req);
      const out = claudeReply(String(b.system ?? ''), b.messages?.[0]?.content);
      return send(res, 200, { content: [{ type: 'text', text: out ? JSON.stringify(out) : 'ready' }] });
    }
    if (p === '/fn/fetch-recipe') {
      const { url: link } = await body(req);
      if (/instagram/.test(link)) return send(res, 200, { url: link, site: 'instagram.com', social: true, title: 'Chef Kay on Instagram', description: '15 minute garlic butter noodles 🍜 save this!' });
      return send(res, 502, { error: { message: 'Couldn’t open that page.' } });
    }
    send(res, 404, { error: { message: 'not found' } });
  } catch (e) { send(res, 500, { error: { message: String(e) } }); }
}).listen(PORT, () => console.log(`mock server on http://localhost:${PORT}`));
