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
drop policy if exists "Public profiles viewable" on public.profiles;
create policy "Public profiles viewable" on public.profiles for select using (true);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles for all using (public.has_role(array['admin']::public.user_role[]));

-- Connected accounts: strictly owner only (tokens are server-side)
drop policy if exists "Owner reads connected accounts" on public.connected_accounts;
create policy "Owner reads connected accounts" on public.connected_accounts for select using (auth.uid() = user_id);
drop policy if exists "Owner deletes connected accounts" on public.connected_accounts;
create policy "Owner deletes connected accounts" on public.connected_accounts for delete using (auth.uid() = user_id);

-- Giveaways & auditability
drop policy if exists "Public giveaways viewable" on public.giveaways;
create policy "Public giveaways viewable" on public.giveaways for select using (is_public or auth.uid() = host_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "Authenticated create giveaways" on public.giveaways;
create policy "Authenticated create giveaways" on public.giveaways for insert with check (auth.uid() = host_id);
drop policy if exists "Hosts update own giveaways" on public.giveaways;
create policy "Hosts update own giveaways" on public.giveaways for update using (auth.uid() = host_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Participants viewable for public giveaways" on public.giveaway_participants;
create policy "Participants viewable for public giveaways" on public.giveaway_participants for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);
drop policy if exists "Draw logs viewable for public giveaways" on public.giveaway_draw_logs;
create policy "Draw logs viewable for public giveaways" on public.giveaway_draw_logs for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);
drop policy if exists "Winners viewable for public giveaways" on public.giveaway_winners;
create policy "Winners viewable for public giveaways" on public.giveaway_winners for select using (
  exists (select 1 from public.giveaways g where g.id = giveaway_id and (g.is_public or g.host_id = auth.uid()))
);

-- Tournaments
drop policy if exists "Public tournaments viewable" on public.tournaments;
create policy "Public tournaments viewable" on public.tournaments for select using (visibility = 'public' or auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "Organizers create tournaments" on public.tournaments;
create policy "Organizers create tournaments" on public.tournaments for insert with check (auth.uid() = organizer_id);
drop policy if exists "Organizers update own tournaments" on public.tournaments;
create policy "Organizers update own tournaments" on public.tournaments for update using (auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Teams viewable" on public.tournament_teams;
create policy "Teams viewable" on public.tournament_teams for select using (true);
drop policy if exists "Captains manage teams" on public.tournament_teams;
create policy "Captains manage teams" on public.tournament_teams for all using (auth.uid() = captain_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Team members viewable" on public.team_members;
create policy "Team members viewable" on public.team_members for select using (true);
drop policy if exists "Registrations viewable" on public.tournament_registrations;
create policy "Registrations viewable" on public.tournament_registrations for select using (true);
drop policy if exists "Users register themselves" on public.tournament_registrations;
create policy "Users register themselves" on public.tournament_registrations for insert with check (auth.uid() = user_id);
drop policy if exists "Matches viewable" on public.matches;
create policy "Matches viewable" on public.matches for select using (true);
drop policy if exists "Match results viewable" on public.match_results;
create policy "Match results viewable" on public.match_results for select using (true);
drop policy if exists "Players submit match results" on public.match_results;
create policy "Players submit match results" on public.match_results for insert with check (auth.uid() = submitted_by);

drop policy if exists "Owner reads notifications" on public.notifications;
create policy "Owner reads notifications" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "Owner updates notifications" on public.notifications;
create policy "Owner updates notifications" on public.notifications for update using (auth.uid() = user_id);
drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs for select using (public.has_role(array['admin']::public.user_role[]));


-- =============================================================================
-- LuckyArena Migration 002: Multi-Game Engine & Clash of Clans Flagship Module
-- =============================================================================

-- Supported Games & Modes
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  is_flagship boolean not null default false,
  scoring_model text not null default 'head_to_head',
  description text,
  accent_color text default '#D4AF72',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.game_modes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  slug text not null,
  name text not null,
  team_size integer not null default 1,
  rules_template jsonb not null default '{}'::jsonb,
  unique (game_id, slug)
);

-- Seed flagship + multi-game catalog
insert into public.games (slug, name, is_flagship, scoring_model, description)
values
  ('clash-of-clans', 'Clash of Clans', true, 'coc_stars_destruction', 'Flagship competitive arena featuring Clan vs Clan Wars (5v5 to 30v30) and Town Hall 1v1 Challenges.'),
  ('bgmi', 'BGMI', false, 'br_placement_kills', 'Battle Royale Solo, Duo, and Squad lobby scoring with placement and elimination points.'),
  ('free-fire', 'Free Fire', false, 'br_placement_kills', 'Fast-paced Battle Royale room fixtures with automated kill + placement point standings.'),
  ('valorant', 'Valorant', false, 'tac_round_win', '5v5 tactical brackets with map vetoes, Best-of-1 and Best-of-3 series.'),
  ('minecraft', 'Minecraft', false, 'custom_points', 'PvP duels, Survival championships, and Build Battle judged competitions.')
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Clash of Clans Flagship Tables
-- -----------------------------------------------------------------------------
create table if not exists public.coc_clans (
  id uuid primary key default gen_random_uuid(),
  clan_tag text unique not null, -- e.g. #2PP0J89R
  name text not null,
  badge_url text,
  description text,
  clan_level integer not null default 1,
  war_league text,
  leader_user_id uuid references public.profiles(id) on delete set null,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  api_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coc_players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  player_tag text unique not null, -- e.g. #9Q8V2YLP
  in_game_name text not null,
  town_hall_level integer not null check (town_hall_level >= 1 and town_hall_level <= 20),
  trophies integer default 0,
  war_stars integer default 0,
  is_verified boolean not null default false,
  api_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coc_clan_members (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.coc_clans(id) on delete cascade,
  player_id uuid not null references public.coc_players(id) on delete cascade,
  clan_role text not null default 'member' check (clan_role in ('leader', 'co_leader', 'elder', 'member')),
  joined_at timestamptz not null default now(),
  unique (clan_id, player_id)
);

create table if not exists public.coc_tournaments (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid references public.profiles(id) on delete set null,
  slug text unique not null,
  title text not null,
  description text,
  banner_url text,
  category text not null check (category in ('clan_vs_clan', 'individual_1v1')),
  format text not null check (format in ('5v5', '10v10', '15v15', '30v30', 'custom_war', '1v1_bo1', '1v1_bo3', 'best_attacker', 'best_defender', 'clan_league')),
  bracket_type public.bracket_type not null default 'single_elimination',
  war_size integer, -- e.g. 5, 10, 15, 30 for Clan vs Clan
  min_town_hall integer not null default 10,
  max_town_hall integer not null default 18,
  th_division_label text, -- e.g. 'TH 15-16'
  max_participants integer not null default 16,
  is_free_entry boolean not null default true check (is_free_entry = true), -- Compliance: CoC player entry must remain free
  sponsor_prize_summary text,
  challenge_protocol text not null default 'arranged_friendly_challenge',
  scoring_rules jsonb not null default '{"three_star":3,"two_star":2,"one_star":1,"zero_star":0,"tiebreaker":"destruction_percent"}'::jsonb,
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  registration_deadline timestamptz,
  starts_at timestamptz,
  status public.tournament_status not null default 'registration_open',
  is_approved boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coc_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.coc_tournaments(id) on delete cascade,
  clan_id uuid references public.coc_clans(id) on delete cascade,
  player_id uuid references public.coc_players(id) on delete cascade,
  registered_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'checked_in')),
  seed_number integer,
  created_at timestamptz not null default now(),
  check (clan_id is not null or player_id is not null)
);

create table if not exists public.coc_fixtures (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.coc_tournaments(id) on delete cascade,
  round_number integer not null default 1,
  match_number integer not null default 1,
  side_a_reg_id uuid references public.coc_registrations(id) on delete set null,
  side_b_reg_id uuid references public.coc_registrations(id) on delete set null,
  prep_starts_at timestamptz,
  battle_starts_at timestamptz,
  battle_ends_at timestamptz,
  challenge_instructions text,
  status text not null default 'scheduled' check (status in ('scheduled', 'prep', 'battle', 'submitted', 'verified', 'disputed')),
  winner_reg_id uuid references public.coc_registrations(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.coc_war_lineups (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.coc_fixtures(id) on delete cascade,
  registration_id uuid not null references public.coc_registrations(id) on delete cascade,
  player_id uuid not null references public.coc_players(id) on delete cascade,
  map_position integer not null,
  town_hall_level integer not null,
  unique (fixture_id, registration_id, player_id)
);

create table if not exists public.coc_attacks (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.coc_fixtures(id) on delete cascade,
  attacker_player_id uuid references public.coc_players(id) on delete set null,
  defender_player_id uuid references public.coc_players(id) on delete set null,
  registration_id uuid not null references public.coc_registrations(id) on delete cascade,
  attack_order integer not null default 1,
  stars integer not null check (stars >= 0 and stars <= 3),
  destruction_percent numeric(5,2) not null check (destruction_percent >= 0 and destruction_percent <= 100),
  duration_seconds integer,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.coc_match_results (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.coc_fixtures(id) on delete cascade,
  -- Original submitted scores kept separate from verified competition points
  submitted_by uuid references public.profiles(id) on delete set null,
  submitted_stars_a integer not null default 0,
  submitted_destruction_a numeric(5,2) not null default 0,
  submitted_stars_b integer not null default 0,
  submitted_destruction_b numeric(5,2) not null default 0,
  in_game_war_result text, -- e.g. 'Clan A 14-13 (94.2% vs 91.8%)'
  -- Verified tournament outcome & custom scoring points
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  verified_stars_a integer,
  verified_destruction_a numeric(5,2),
  verified_stars_b integer,
  verified_destruction_b numeric(5,2),
  custom_points_a numeric(6,2) default 0,
  custom_points_b numeric(6,2) default 0,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.coc_evidence (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.coc_fixtures(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  evidence_type text not null default 'screenshot' check (evidence_type in ('screenshot', 'replay_link', 'war_log')),
  file_url text not null,
  caption text,
  created_at timestamptz not null default now()
);

create table if not exists public.coc_disputes (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.coc_fixtures(id) on delete cascade,
  raised_by uuid references public.profiles(id) on delete set null,
  reason text not null,
  evidence_url text,
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'dismissed')),
  resolution_notes text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.coc_standings (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.coc_tournaments(id) on delete cascade,
  registration_id uuid not null references public.coc_registrations(id) on delete cascade,
  matches_played integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  total_stars integer not null default 0,
  avg_destruction numeric(5,2) not null default 0,
  three_star_count integer not null default 0,
  points numeric(8,2) not null default 0,
  rank_position integer,
  updated_at timestamptz not null default now(),
  unique (tournament_id, registration_id)
);

create table if not exists public.coc_champions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.coc_tournaments(id) on delete set null,
  tournament_title text not null,
  season_label text not null,
  category text not null,
  winner_name text not null,
  winner_tag text not null,
  total_stars integer not null default 0,
  avg_destruction numeric(5,2) not null default 0,
  crowned_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Compliant Organizer Subscriptions & Sponsored Prizes
-- -----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'organizer_pro', 'esports_studio')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'cancelled')),
  custom_branding_enabled boolean not null default false,
  advanced_analytics_enabled boolean not null default false,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.sponsor_prizes (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.coc_tournaments(id) on delete cascade,
  sponsor_name text not null,
  prize_title text not null,
  prize_description text,
  eligibility_rules text,
  is_approved boolean not null default false,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.games enable row level security;
alter table public.game_modes enable row level security;
alter table public.coc_clans enable row level security;
alter table public.coc_players enable row level security;
alter table public.coc_clan_members enable row level security;
alter table public.coc_tournaments enable row level security;
alter table public.coc_registrations enable row level security;
alter table public.coc_fixtures enable row level security;
alter table public.coc_war_lineups enable row level security;
alter table public.coc_attacks enable row level security;
alter table public.coc_match_results enable row level security;
alter table public.coc_evidence enable row level security;
alter table public.coc_disputes enable row level security;
alter table public.coc_standings enable row level security;
alter table public.coc_champions enable row level security;
alter table public.subscriptions enable row level security;
alter table public.sponsor_prizes enable row level security;

-- Read policies
drop policy if exists "Games viewable" on public.games;
create policy "Games viewable" on public.games for select using (true);
drop policy if exists "Game modes viewable" on public.game_modes;
create policy "Game modes viewable" on public.game_modes for select using (true);
drop policy if exists "CoC clans viewable" on public.coc_clans;
create policy "CoC clans viewable" on public.coc_clans for select using (true);
drop policy if exists "CoC players viewable" on public.coc_players;
create policy "CoC players viewable" on public.coc_players for select using (true);
drop policy if exists "CoC clan members viewable" on public.coc_clan_members;
create policy "CoC clan members viewable" on public.coc_clan_members for select using (true);
drop policy if exists "CoC tournaments viewable" on public.coc_tournaments;
create policy "CoC tournaments viewable" on public.coc_tournaments for select using (visibility = 'public' or auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "CoC registrations viewable" on public.coc_registrations;
create policy "CoC registrations viewable" on public.coc_registrations for select using (true);
drop policy if exists "CoC fixtures viewable" on public.coc_fixtures;
create policy "CoC fixtures viewable" on public.coc_fixtures for select using (true);
drop policy if exists "CoC lineups viewable" on public.coc_war_lineups;
create policy "CoC lineups viewable" on public.coc_war_lineups for select using (true);
drop policy if exists "CoC attacks viewable" on public.coc_attacks;
create policy "CoC attacks viewable" on public.coc_attacks for select using (true);
drop policy if exists "CoC match results viewable" on public.coc_match_results;
create policy "CoC match results viewable" on public.coc_match_results for select using (true);
drop policy if exists "CoC evidence viewable" on public.coc_evidence;
create policy "CoC evidence viewable" on public.coc_evidence for select using (true);
drop policy if exists "CoC disputes viewable" on public.coc_disputes;
create policy "CoC disputes viewable" on public.coc_disputes for select using (true);
drop policy if exists "CoC standings viewable" on public.coc_standings;
create policy "CoC standings viewable" on public.coc_standings for select using (true);
drop policy if exists "CoC champions viewable" on public.coc_champions;
create policy "CoC champions viewable" on public.coc_champions for select using (true);
drop policy if exists "Owner reads subscriptions" on public.subscriptions;
create policy "Owner reads subscriptions" on public.subscriptions for select using (auth.uid() = user_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "Sponsor prizes viewable" on public.sponsor_prizes;
create policy "Sponsor prizes viewable" on public.sponsor_prizes for select using (is_approved or public.has_role(array['organizer', 'admin']::public.user_role[]));

-- Write policies
drop policy if exists "Users register clans" on public.coc_clans;
create policy "Users register clans" on public.coc_clans for insert with check (auth.uid() = leader_user_id);
drop policy if exists "Leaders update clans" on public.coc_clans;
create policy "Leaders update clans" on public.coc_clans for update using (auth.uid() = leader_user_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "Users register player profile" on public.coc_players;
create policy "Users register player profile" on public.coc_players for insert with check (auth.uid() = user_id);
drop policy if exists "Organizers create coc tournaments" on public.coc_tournaments;
create policy "Organizers create coc tournaments" on public.coc_tournaments for insert with check (auth.uid() = organizer_id);
drop policy if exists "Organizers update coc tournaments" on public.coc_tournaments;
create policy "Organizers update coc tournaments" on public.coc_tournaments for update using (auth.uid() = organizer_id or public.has_role(array['admin']::public.user_role[]));
drop policy if exists "Participants register in coc tournaments" on public.coc_registrations;
create policy "Participants register in coc tournaments" on public.coc_registrations for insert with check (auth.uid() = registered_by);
drop policy if exists "Participants submit evidence" on public.coc_evidence;
create policy "Participants submit evidence" on public.coc_evidence for insert with check (auth.uid() = uploaded_by);
drop policy if exists "Participants raise disputes" on public.coc_disputes;
create policy "Participants raise disputes" on public.coc_disputes for insert with check (auth.uid() = raised_by);
drop policy if exists "Organizers verify match results" on public.coc_match_results;
create policy "Organizers verify match results" on public.coc_match_results for update using (public.has_role(array['organizer', 'admin']::public.user_role[]));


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
drop policy if exists "CoC challenges viewable" on public.coc_challenges;
create policy "CoC challenges viewable" on public.coc_challenges for select using (true);
drop policy if exists "Authenticated post challenges" on public.coc_challenges;
create policy "Authenticated post challenges" on public.coc_challenges for insert with check (auth.role() = 'authenticated');

-- Store snapshot table for fast hydration & atomic state sync alongside relational tables
create table if not exists public.luckyarena_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.luckyarena_state enable row level security;
drop policy if exists "Public reads state" on public.luckyarena_state;
create policy "Public reads state" on public.luckyarena_state for select using (true);

