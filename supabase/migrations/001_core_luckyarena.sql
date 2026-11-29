-- =============================================================================
-- LuckyArena Migration 001: Core Platform, Auth, Giveaways & Multi-Game Base
-- =============================================================================

create extension if not exists "pgcrypto";

-- Custom types
do $$ begin
  create type public.user_role as enum ('user', 'organizer', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.giveaway_platform as enum ('youtube', 'instagram', 'manual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.giveaway_status as enum ('draft', 'ready', 'completed', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tournament_format as enum ('solo', 'duo', 'squad', '5v5', 'clan_war', '1v1');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.bracket_type as enum ('single_elimination', 'double_elimination', 'round_robin', 'league');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tournament_status as enum ('upcoming', 'registration_open', 'live', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 1. Profiles & Connected Social Accounts
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  role public.user_role not null default 'user',
  is_verified boolean not null default false,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('youtube', 'instagram', 'google', 'supercell')),
  provider_account_id text not null,
  handle text,
  account_type text, -- e.g. 'professional_creator', 'business', 'channel'
  encrypted_access_token text,
  encrypted_refresh_token text,
  token_expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, platform, provider_account_id)
);

-- -----------------------------------------------------------------------------
-- 2. Giveaways & Auditable Cryptographic Random Winner Engine
-- -----------------------------------------------------------------------------
create table if not exists public.giveaways (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  platform public.giveaway_platform not null,
  source_url text,
  source_media_id text,
  prize_title text not null,
  winner_count integer not null default 1 check (winner_count >= 1 and winner_count <= 100),
  deduplicate_users boolean not null default true,
  required_keyword text,
  exclude_previous_winners boolean not null default true,
  require_min_subscribers boolean not null default false,
  status public.giveaway_status not null default 'draft',
  total_imported_comments integer not null default 0,
  eligible_participant_count integer not null default 0,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.giveaway_participants (
  id uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  external_comment_id text,
  username text not null,
  display_name text,
  avatar_url text,
  comment_text text,
  commented_at timestamptz,
  is_eligible boolean not null default true,
  exclusion_reason text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_giveaway_participants_giveaway on public.giveaway_participants(giveaway_id);

create table if not exists public.giveaway_draw_logs (
  id uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  drawn_by uuid references public.profiles(id) on delete set null,
  eligible_count integer not null,
  requested_winners integer not null,
  snapshot_sha256 text not null,
  rng_algorithm text not null default 'node:crypto.randomInt',
  winner_participant_ids uuid[] not null,
  filter_config jsonb not null default '{}'::jsonb,
  drawn_at timestamptz not null default now()
);

create table if not exists public.giveaway_winners (
  id uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  draw_log_id uuid not null references public.giveaway_draw_logs(id) on delete cascade,
  participant_id uuid references public.giveaway_participants(id) on delete set null,
  rank_position integer not null default 1,
  username text not null,
  avatar_url text,
  winning_comment text,
  certificate_code text unique not null,
  claimed boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Generic Multi-Game Tournaments
-- -----------------------------------------------------------------------------
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid references public.profiles(id) on delete set null,
  slug text unique not null,
  title text not null,
  game_slug text not null,
  description text,
  banner_url text,
  format public.tournament_format not null default 'squad',
  bracket_type public.bracket_type not null default 'single_elimination',
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  invite_code text,
  max_participants integer not null default 32 check (max_participants >= 2 and max_participants <= 512),
  registration_deadline timestamptz,
  starts_at timestamptz,
  prize_info text,
  rules_text text,
  is_free_entry boolean not null default true,
  scoring_config jsonb not null default '{}'::jsonb,
  status public.tournament_status not null default 'registration_open',
  is_approved boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tournament_teams (
  id uuid primary key default gen_random_uuid(),
  captain_id uuid references public.profiles(id) on delete set null,
  name text not null,
  tag text not null,
  game_slug text not null,
  logo_url text,
  invite_code text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.tournament_teams(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  in_game_name text not null,
  in_game_id text,
  role text not null default 'player' check (role in ('captain', 'co_captain', 'player', 'substitute')),
  joined_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table if not exists public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid references public.tournament_teams(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  participant_name text not null,
  seed_number integer,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected', 'checked_in')),
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_number integer not null default 1,
  match_number integer not null default 1,
  bracket_side text not null default 'winners' check (bracket_side in ('winners', 'losers', 'finals', 'group')),
  participant_a_reg_id uuid references public.tournament_registrations(id) on delete set null,
  participant_b_reg_id uuid references public.tournament_registrations(id) on delete set null,
  participant_a_name text,
  participant_b_name text,
  score_a integer not null default 0,
  score_b integer not null default 0,
  winner_reg_id uuid references public.tournament_registrations(id) on delete set null,
  scheduled_at timestamptz,
  room_details jsonb not null default '{}'::jsonb,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'submitted', 'verified', 'disputed')),
  created_at timestamptz not null default now()
);

create table if not exists public.match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  submitted_score_a integer not null,
  submitted_score_b integer not null,
  placement_data jsonb not null default '{}'::jsonb,
  proof_url text,
  notes text,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. Notifications & Audit Logs
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'system',
  href text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_state jsonb,
  after_state jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.giveaways enable row level security;
alter table public.giveaway_participants enable row level security;
alter table public.giveaway_draw_logs enable row level security;
alter table public.giveaway_winners enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.matches enable row level security;
alter table public.match_results enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Helper function to check admin/organizer role
create or replace function public.has_role(required_roles public.user_role[])
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = any(required_roles) and not is_suspended
  );
$$;

-- Profiles policies
create policy "Public profiles viewable" on public.profiles for select using (true);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Admins manage profiles" on public.profiles for all using (public.has_role(array['admin']::public.user_role[]));

-- Connected accounts: strictly owner only (tokens are server-side)
create policy "Owner reads connected accounts" on public.connected_accounts for select using (auth.uid() = user_id);
create policy "Owner deletes connected accounts" on public.connected_accounts for delete using (auth.uid() = user_id);

-- Giveaways & auditability
create policy "Public giveaways viewable" on public.giveaways for select using (is_public or auth.uid() = host_id or public.has_role(array['admin']::public.user_role[]));
create policy "Authenticated create giveaways" on public.giveaways for insert with check (auth.uid() = host_id);
create policy "Hosts update own giveaways" on public.giveaways for update using (auth.uid() = host_id or public.has_role(array['admin']::public.user_role[]));

create policy "Participants viewable for public giveaways" on public.giveaway_participants for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);
create policy "Draw logs viewable for public giveaways" on public.giveaway_draw_logs for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);
create policy "Winners viewable for public giveaways" on public.giveaway_winners for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);

-- Tournaments
create policy "Public tournaments viewable" on public.tournaments for select using (visibility = 'public' or auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));
create policy "Organizers create tournaments" on public.tournaments for insert with check (auth.uid() = organizer_id);
create policy "Organizers update own tournaments" on public.tournaments for update using (auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));

create policy "Teams viewable" on public.tournament_teams for select using (true);
create policy "Captains manage teams" on public.tournament_teams for all using (auth.uid() = captain_id or public.has_role(array['admin']::public.user_role[]));

create policy "Team members viewable" on public.team_members for select using (true);
create policy "Registrations viewable" on public.tournament_registrations for select using (true);
create policy "Users register themselves" on public.tournament_registrations for insert with check (auth.uid() = user_id);
create policy "Matches viewable" on public.matches for select using (true);
create policy "Match results viewable" on public.match_results for select using (true);
create policy "Players submit match results" on public.match_results for insert with check (auth.uid() = submitted_by);

create policy "Owner reads notifications" on public.notifications for select using (auth.uid() = user_id);
create policy "Owner updates notifications" on public.notifications for update using (auth.uid() = user_id);
create policy "Admins read audit logs" on public.audit_logs for select using (public.has_role(array['admin']::public.user_role[]));
