-- Opus: Apple Health sync (steps, Apple Watch calories, weight) from an iPhone Shortcut.
-- Paste this whole file into Supabase > SQL Editor > New query > Run (once). Safe to re-run.

-- One private key per person. Only a fingerprint (hash) of the key is stored, never the key itself.
create table if not exists public.health_tokens (
  token_hash text primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
-- No policies: nobody can read this table through the API. Only the two functions below use it.
alter table public.health_tokens enable row level security;

-- Makes a new key for the signed-in person (replacing any old one) and returns it once.
create or replace function public.create_health_token()
returns text language plpgsql security definer set search_path = public as $$
declare t text; h uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select household_id into h from public.members where user_id = auth.uid();
  if h is null then raise exception 'Join a household first'; end if;
  t := 'opus_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  delete from public.health_tokens where user_id = auth.uid();
  insert into public.health_tokens (token_hash, user_id, household_id)
    values (encode(sha256(convert_to(t, 'UTF8')), 'hex'), auth.uid(), h);
  return t;
end;
$$;

-- Turns Apple Health sync off for the signed-in person.
create or replace function public.revoke_health_token()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.health_tokens where user_id = auth.uid();
end;
$$;

-- Called by the health server function with the key from the Shortcut.
-- Writes one day's numbers as that person's own items, so both phones get them live.
create or replace function public.health_ingest(p_token text, p_day jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare tk public.health_tokens; d text; wd text;
begin
  select * into tk from public.health_tokens
    where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if tk.user_id is null then raise exception 'Unknown Opus health key'; end if;
  if not exists (select 1 from public.members where user_id = tk.user_id and household_id = tk.household_id) then
    raise exception 'This key belongs to someone who left the household';
  end if;

  d := p_day->>'date';
  if d is null or d !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Bad date'; end if;

  insert into public.items (household_id, owner, kind, id, data)
    values (tk.household_id, tk.user_id, 'health', tk.user_id || ':' || d,
            (p_day - 'weightLb' - 'weightDate') || jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint))
    -- A day's totals only go up. If a run reads nothing (e.g. the phone was locked, so Health
    -- wouldn't share data) and sends 0, keep the higher numbers already saved.
    on conflict (household_id, kind, id) do update set deleted = false, data =
      excluded.data || jsonb_strip_nulls(jsonb_build_object(
        'steps', greatest((items.data->>'steps')::numeric, (excluded.data->>'steps')::numeric),
        'activeKcal', greatest((items.data->>'activeKcal')::numeric, (excluded.data->>'activeKcal')::numeric),
        'restingKcal', greatest((items.data->>'restingKcal')::numeric, (excluded.data->>'restingKcal')::numeric),
        'exerciseMin', greatest((items.data->>'exerciseMin')::numeric, (excluded.data->>'exerciseMin')::numeric)));

  if p_day ? 'weightLb' then
    wd := coalesce(p_day->>'weightDate', d);
    if wd !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Bad weight date'; end if;
    insert into public.items (household_id, owner, kind, id, data)
      values (tk.household_id, tk.user_id, 'weight', tk.user_id || ':' || wd,
              jsonb_build_object('date', wd, 'lb', (p_day->>'weightLb')::numeric))
      on conflict (household_id, kind, id) do update set data = excluded.data, deleted = false;
  end if;

  update public.health_tokens set last_used_at = now() where token_hash = tk.token_hash;
  return jsonb_build_object('ok', true, 'date', d);
end;
$$;

revoke execute on function public.create_health_token() from public, anon;
revoke execute on function public.revoke_health_token() from public, anon;
revoke execute on function public.health_ingest(text, jsonb) from public;
grant execute on function public.create_health_token() to authenticated;
grant execute on function public.revoke_health_token() to authenticated;
grant execute on function public.health_ingest(text, jsonb) to anon, authenticated;
