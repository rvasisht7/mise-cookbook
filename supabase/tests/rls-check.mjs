import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
const db = new PGlite();
// minimal stand-in for Supabase's auth schema and roles
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon; create role authenticated;
  grant usage on schema public, auth to anon, authenticated;
  create publication supabase_realtime;
  insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
`);
await db.exec(fs.readFileSync(new URL('../migrations/20261215000000_mise.sql', import.meta.url), 'utf8'));
// run twice: the migration must be safe to re-run
await db.exec(fs.readFileSync(new URL('../migrations/20261215000000_mise.sql', import.meta.url), 'utf8'));
await db.exec(`grant select, insert, update, delete on all tables in schema public to authenticated;`);

const RIT = '11111111-1111-1111-1111-111111111111', PAR = '22222222-2222-2222-2222-222222222222', STRANGER = '33333333-3333-3333-3333-333333333333';
let pass = 0, fail = 0;
const as = async (uid, sql, params = []) => {
  await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
};
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name); };
const throws = async (name, fn, match) => { try { await fn(); ok(name + ' (should have failed)', false); } catch (e) { ok(name, !match || String(e.message).includes(match)); } };

const [h] = await as(RIT, `select * from create_household('Our place', 'Ritvik')`);
ok('create household returns invite code', /^[0-9A-F]{8}$/.test(h.invite_code));
await throws('cannot create a second household', () => as(RIT, `select * from create_household('Again', 'Ritvik')`), 'already in a household');
await throws('wrong invite code is rejected', () => as(PAR, `select * from join_household('NOPE1234', 'Partner')`), 'No household');
const [j] = await as(PAR, `select * from join_household($1, 'Partner')`, [h.invite_code.toLowerCase() + ' ']);
ok('partner joins with code (case and spaces ignored)', j.id === h.id);
ok('both members visible to each other', (await as(PAR, `select * from members`)).length === 2);

// shared and personal items
await as(RIT, `insert into items (household_id, owner, kind, id, data) values ($1, null, 'grocery', 'g1', '{"name":"Eggs"}')`, [h.id]);
await as(RIT, `insert into items (household_id, owner, kind, id, data) values ($1, $2, 'meal', '${RIT}:m1', '{"kcal":500}')`, [h.id, RIT]);
await as(PAR, `insert into items (household_id, owner, kind, id, data) values ($1, $2, 'meal', '${PAR}:m1', '{"kcal":400}')`, [h.id, PAR]);
ok('partner can read Ritvik’s meals (view only)', (await as(PAR, `select * from items where kind='meal'`)).length === 2);
const upd = await as(PAR, `update items set data='{"kcal":9999}' where id='${RIT}:m1' returning *`);
ok('partner cannot edit Ritvik’s meal', upd.length === 0);
await throws('partner cannot add a meal as Ritvik', () => as(PAR, `insert into items (household_id, owner, kind, id, data) values ($1, $2, 'meal', 'fake', '{}')`, [h.id, RIT]), 'row-level security');
const shared = await as(PAR, `update items set data='{"name":"Eggs","checked":true}' where kind='grocery' and id='g1' returning updated_by, owner`);
ok('partner can tick the shared grocery list', shared.length === 1 && shared[0].updated_by === PAR);
const steal = await as(PAR, `update items set owner=$1 where kind='grocery' and id='g1' returning owner`, [PAR]);
ok('shared item cannot be turned into a personal one', steal[0].owner === null);
const spoof = await as(PAR, `update items set updated_by=$1 where kind='grocery' and id='g1' returning updated_by`, [RIT]);
ok('updated_by cannot be spoofed', spoof[0].updated_by === PAR);

// outsiders
ok('stranger sees no households', (await as(STRANGER, `select * from households`)).length === 0);
ok('stranger sees no items', (await as(STRANGER, `select * from items`)).length === 0);
await throws('stranger cannot write into the household', () => as(STRANGER, `insert into items (household_id, owner, kind, id, data) values ($1, null, 'grocery', 'x', '{}')`, [h.id]), 'row-level security');
ok('stranger cannot rename others', (await as(STRANGER, `update members set display_name='hacked' returning *`)).length === 0);
await throws('anonymous users cannot call create_household', async () => { await db.exec('set role anon'); try { await db.query(`select create_household('x','y')`); } finally { await db.exec('reset role'); } }, 'permission denied');

// household limit
for (let n = 4; n <= 6; n++) await db.query(`insert into auth.users values ($1)`, [`4444444${n}-4444-4444-4444-444444444444`]);
await as('44444444-4444-4444-4444-444444444444', `select * from join_household($1, 'Three')`, [h.invite_code]);
await as('44444445-4444-4444-4444-444444444444', `select * from join_household($1, 'Four')`, [h.invite_code]);
await throws('fifth member is refused', () => as('44444446-4444-4444-4444-444444444444', `select * from join_household($1, 'Five')`, [h.invite_code]), 'full');
ok('realtime publication includes items', (await db.query(`select * from pg_publication_tables where pubname='supabase_realtime' and tablename='items'`)).rows.length === 1);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
