-- =============================================================================
-- LuckyArena Migration 003: Auth Profile Trigger & CoC War Challenges Table
-- =============================================================================

-- Auto-create public.profiles row when a new user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name, avatar_url, role, is_verified)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url',
    'user',
    (new.email_confirmed_at is not null)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Clan vs Clan War Challenge Marketplace table
create table if not exists public.coc_challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_clan_name text not null,
  challenger_clan_tag text not null,
  war_size integer not null check (war_size in (5, 10, 15, 30)),
  min_town_hall integer not null default 15,
  max_town_hall integer not null default 17,
  proposed_time timestamptz not null,
  notes text,
  accepted_by_clan_name text,
  accepted_by_clan_tag text,
  status text not null default 'open' check (status in ('open', 'accepted', 'confirmed', 'completed')),
  created_at timestamptz not null default now()
);

alter table public.coc_challenges enable row level security;
create policy "CoC challenges viewable" on public.coc_challenges for select using (true);
create policy "Authenticated post challenges" on public.coc_challenges for insert with check (auth.role() = 'authenticated');

-- Store snapshot table for fast hydration & atomic state sync alongside relational tables
create table if not exists public.luckyarena_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.luckyarena_state enable row level security;
create policy "Public reads state" on public.luckyarena_state for select using (true);
