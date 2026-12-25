-- Mise: shared household kitchen + per-person tracking.
-- Paste this whole file into Supabase > SQL Editor > New query > Run (once).

-- ---------- tables ----------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id) -- one household per person
);

-- Everything the app stores. owner is null for shared kitchen data (fridge, grocery list,
-- recipes, prices) and set to a user for personal data (meals, weight, goals, ratings).
create table if not exists public.items (
  household_id uuid not null references public.households (id) on delete cascade,
  owner uuid references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) <= 40),
  id text not null check (char_length(id) <= 120),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (household_id, kind, id)
);
create index if not exists items_household_updated on public.items (household_id, updated_at);

-- ---------- helpers ----------
create or replace function public.is_member(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.household_id = h and m.user_id = auth.uid());
$$;

-- who wrote it and when is always set by the database, never trusted from the phone
create or replace function public.items_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then
    -- an item can't change hands between shared and personal
    new.owner := old.owner;
  end if;
  return new;
end;
$$;
drop trigger if exists items_stamp on public.items;
create trigger items_stamp before insert or update on public.items
  for each row execute function public.items_stamp();

-- ---------- row level security ----------
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;

drop policy if exists "members see their household" on public.households;
create policy "members see their household" on public.households
  for select to authenticated using (public.is_member(id));

drop policy if exists "members see each other" on public.members;
create policy "members see each other" on public.members
  for select to authenticated using (public.is_member(household_id));

drop policy if exists "rename yourself" on public.members;
create policy "rename yourself" on public.members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "leave household" on public.members;
create policy "leave household" on public.members
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "read household items" on public.items;
create policy "read household items" on public.items
  for select to authenticated using (public.is_member(household_id));

drop policy if exists "add shared or own items" on public.items;
create policy "add shared or own items" on public.items
  for insert to authenticated
  with check (public.is_member(household_id) and (owner is null or owner = auth.uid()));

drop policy if exists "edit shared or own items" on public.items;
create policy "edit shared or own items" on public.items
  for update to authenticated
  using (public.is_member(household_id) and (owner is null or owner = auth.uid()))
  with check (public.is_member(household_id) and (owner is null or owner = auth.uid()));

-- ---------- create / join ----------
create or replace function public.create_household(p_name text, p_display_name text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'You are already in a household';
  end if;
  insert into public.households (name, created_by) values (trim(p_name), auth.uid()) returning * into h;
  insert into public.members (household_id, user_id, display_name) values (h.id, auth.uid(), trim(p_display_name));
  return h;
end;
$$;

create or replace function public.join_household(p_code text, p_display_name text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'You are already in a household';
  end if;
  select * into h from public.households where invite_code = upper(trim(p_code));
  if h.id is null then raise exception 'No household has that invite code'; end if;
  if (select count(*) from public.members where household_id = h.id) >= 4 then
    raise exception 'That household is full';
  end if;
  insert into public.members (household_id, user_id, display_name) values (h.id, auth.uid(), trim(p_display_name));
  return h;
end;
$$;

revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;

-- ---------- live updates ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.items;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.members;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- New Supabase projects don't expose tables to the API automatically.
grant usage on schema public to authenticated;
grant select, insert, update on public.items to authenticated;
grant select on public.households to authenticated;
grant select, update, delete on public.members to authenticated;
