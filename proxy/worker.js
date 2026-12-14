/**
 * Optional Cloudflare Worker that keeps your Claude API key on a server instead of your phone.
 *
 * Setup (free tier is plenty for one person):
 *   npm create cloudflare@latest mise-proxy  (choose "Hello World" Worker), replace src/index.js with this file
 *   npx wrangler secret put ANTHROPIC_API_KEY   # your sk-ant-... key
 *   npx wrangler secret put APP_TOKEN           # any long random string; also paste it into Mise > Settings
 *   set ALLOWED_ORIGIN in wrangler.toml [vars], e.g. "https://<your-username>.github.io"
 *   npx wrangler deploy
 * Then in Mise > Settings: clear the API key, set Proxy URL to the worker URL and Proxy token to APP_TOKEN.
 */
const MAX_BODY = 6_000_000; // photos are resized in the app, so requests stay well under this

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const cors = {
      'access-control-allow-origin': env.ALLOWED_ORIGIN || origin,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type, x-mise-token',
      vary: 'origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return json({ error: { message: 'POST only' } }, 405, cors);
    if (env.ALLOWED_ORIGIN && origin !== env.ALLOWED_ORIGIN) return json({ error: { message: 'Origin not allowed' } }, 403, cors);
    if (!env.APP_TOKEN || request.headers.get('x-mise-token') !== env.APP_TOKEN) return json({ error: { message: 'Bad or missing proxy token' } }, 401, cors);

    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: { message: 'Request too large' } }, 413, cors);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: { message: 'Invalid JSON' } }, 400, cors); }
    // only pass through the fields the app uses, and cap output size
    const forward = { model: body.model, system: body.system, messages: body.messages, max_tokens: Math.min(Number(body.max_tokens) || 1000, 4000) };

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(forward)
    });
    return new Response(res.body, { status: res.status, headers: { ...cors, 'content-type': 'application/json' } });
  }
};

const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json' } });
