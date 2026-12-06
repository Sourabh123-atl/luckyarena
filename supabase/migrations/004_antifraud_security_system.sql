-- =============================================================================
-- LuckyArena Migration 004: Advanced Anti-Fake User & Giveaway Fraud Prevention
-- Privacy-respecting, multi-signal, server-enforced anti-fraud architecture
-- =============================================================================

-- Ensure pgcrypto is enabled
create extension if not exists "pgcrypto";

-- 1. First-party session tracking (no covert hardware fingerprinting or MAC/IMEI)
create table if not exists public.security_sessions (
  id uuid primary key default gen_random_uuid(),
  session_key text unique not null,
  user_id text not null,
  user_agent_family text not null default 'browser',
  created_ip_hash text,
  last_ip_hash text,
  network_bucket text,
  switched_accounts_count integer not null default 0,
  account_ids_seen text[] not null default array[]::text[],
  is_revoked boolean not null default false,
  revoked_at timestamptz,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists idx_security_sessions_user on public.security_sessions(user_id);
create index if not exists idx_security_sessions_active on public.security_sessions(is_revoked, last_active_at desc);

-- 2. Privacy-conscious network risk telemetry (HMAC-hashed IPs, coarse network buckets)
create table if not exists public.participant_network_events (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  session_id text,
  ip_hash text not null,
  network_bucket text not null,
  country_code text,
  is_vpn_or_proxy_suspected boolean not null default false,
  intel_provider_status text not null default 'unavailable',
  event_type text not null check (event_type in ('register', 'login', 'entry', 'verification', 'api_burst')),
  created_at timestamptz not null default now(),
  retain_until timestamptz not null default (now() + interval '90 days')
);
create index if not exists idx_net_events_bucket_time on public.participant_network_events(network_bucket, created_at desc);
create index if not exists idx_net_events_user_time on public.participant_network_events(user_id, created_at desc);

-- 3. Connected social accounts (official OAuth / verified platform account IDs)
alter table if exists public.connected_accounts
  add column if not exists platform_account_id text,
  add column if not exists verification_method text not null default 'self_reported',
  add column if not exists ownership_verified_at timestamptz;

create table if not exists public.connected_social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  platform text not null check (platform in ('youtube', 'instagram', 'facebook', 'supercell', 'google')),
  platform_account_id text,
  handle text not null,
  verification_status text not null default 'unavailable' check (verification_status in ('verified_oauth', 'self_reported', 'unavailable', 'revoked')),
  verification_source text not null default 'none',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_social_accounts_user on public.connected_social_accounts(user_id);
create index if not exists idx_social_accounts_platform_pid on public.connected_social_accounts(platform, platform_account_id) where platform_account_id is not null;

-- 4. Giveaway entries with transactional uniqueness & security hold statuses
create table if not exists public.giveaway_entries (
  id uuid primary key default gen_random_uuid(),
  giveaway_id text not null,
  user_id text,
  session_id text,
  connected_social_id uuid references public.connected_social_accounts(id) on delete set null,
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok', 'facebook', 'manual')),
  platform_account_id text,
  external_comment_id text,
  handle_normalized text not null,
  comment_text text not null default '',
  entry_status text not null default 'eligible' check (entry_status in ('eligible', 'held', 'rejected', 'excluded')),
  risk_level text not null default 'LOW' check (risk_level in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  risk_score integer not null default 0,
  rule_applied text,
  created_at timestamptz not null default now()
);
create unique index if not exists idx_giveaway_entries_unique_comment
  on public.giveaway_entries(giveaway_id, external_comment_id)
  where external_comment_id is not null and entry_status in ('eligible', 'held');
create unique index if not exists idx_giveaway_entries_unique_user
  on public.giveaway_entries(giveaway_id, user_id)
  where user_id is not null and entry_status in ('eligible', 'held');
create unique index if not exists idx_giveaway_entries_unique_social
  on public.giveaway_entries(giveaway_id, platform, platform_account_id)
  where platform_account_id is not null and entry_status in ('eligible', 'held');

-- 5. Cross-account identity links (voluntary or verified admin links; never auto-exposed publicly)
create table if not exists public.participant_identity_links (
  id uuid primary key default gen_random_uuid(),
  primary_user_id text not null,
  linked_user_id text not null,
  link_reason text not null,
  confidence_score integer not null default 0 check (confidence_score between 0 and 100),
  is_confirmed_same_person boolean not null default false,
  verified_by text,
  created_at timestamptz not null default now(),
  unique (primary_user_id, linked_user_id)
);

-- 6. Participant verifications (Basic / Standard / High Security)
create table if not exists public.participant_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id text unique not null,
  verification_level text not null default 'none' check (verification_level in ('none', 'basic', 'standard', 'high_security')),
  email_verified boolean not null default false,
  email_verified_at timestamptz,
  captcha_verified_at timestamptz,
  phone_masked text,
  phone_verified boolean not null default false,
  phone_verified_at timestamptz,
  account_age_days integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 7. Fraud detection events & explainable multi-signal risk scores
create table if not exists public.fraud_detection_events (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  giveaway_id text,
  entry_id text,
  session_id text,
  rule_id text not null,
  signal_type text not null,
  severity text not null check (severity in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  score_delta integer not null default 0,
  is_weak_signal boolean not null default false,
  explanation text not null,
  evidence_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_fraud_events_user on public.fraud_detection_events(user_id, created_at desc);

create table if not exists public.fraud_risk_scores (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  giveaway_id text,
  entry_id text,
  total_score integer not null default 0 check (total_score between 0 and 100),
  risk_level text not null check (risk_level in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  signals_json jsonb not null default '[]'::jsonb,
  evaluated_at timestamptz not null default now()
);

-- 8. Admin investigation cases, evidence & appeals
create table if not exists public.fraud_review_cases (
  id uuid primary key default gen_random_uuid(),
  giveaway_id text,
  entry_id text,
  user_id text,
  handle text,
  status text not null default 'open' check (status in (
    'open',
    'additional_verification_requested',
    'released',
    'rejected',
    'appealed',
    'appeal_approved',
    'appeal_denied'
  )),
  risk_level text not null check (risk_level in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  risk_score integer not null default 0,
  summary text not null,
  appeal_message text,
  appealed_at timestamptz,
  admin_decision text,
  admin_reason text,
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.fraud_review_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid references public.fraud_review_cases(id) on delete cascade not null,
  event_id uuid references public.fraud_detection_events(id) on delete set null,
  signal_type text not null,
  label text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

-- 9. Frozen eligibility snapshots, explicit exclusion logs & winner post-verification
create table if not exists public.giveaway_eligibility_snapshots (
  id uuid primary key default gen_random_uuid(),
  giveaway_id text not null,
  draw_id text not null,
  total_entries integer not null default 0,
  eligible_count integer not null default 0,
  held_count integer not null default 0,
  excluded_count integer not null default 0,
  duplicate_social_blocked integer not null default 0,
  snapshot_sha256 text not null,
  rule_config_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.giveaway_exclusions (
  id uuid primary key default gen_random_uuid(),
  giveaway_id text not null,
  snapshot_id uuid references public.giveaway_eligibility_snapshots(id) on delete cascade,
  entry_id text,
  user_id text,
  handle text not null,
  reason_code text not null,
  reason_detail text not null,
  evidence_ref text,
  created_at timestamptz not null default now()
);

create table if not exists public.winner_verification (
  id uuid primary key default gen_random_uuid(),
  draw_id text not null,
  winner_id text not null,
  user_id text,
  handle text not null,
  pre_check_passed boolean not null default false,
  post_check_passed boolean not null default false,
  social_ownership_status text not null default 'unverified',
  verification_level text not null default 'none',
  status text not null default 'pending_review' check (status in ('pending_review', 'verified', 'disqualified', 'appealed')),
  notes text,
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 10. Immutable security & admin audit logs
create table if not exists public.security_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id text,
  actor_username text not null,
  actor_role text not null default 'system',
  action text not null,
  target_type text not null,
  target_id text not null,
  reason text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Row Level Security (strict PII minimization: admins inspect investigations; users see own verifications & sessions)
alter table public.security_sessions enable row level security;
alter table public.participant_network_events enable row level security;
alter table public.connected_social_accounts enable row level security;
alter table public.giveaway_entries enable row level security;
alter table public.participant_identity_links enable row level security;
alter table public.participant_verifications enable row level security;
alter table public.fraud_detection_events enable row level security;
alter table public.fraud_risk_scores enable row level security;
alter table public.fraud_review_cases enable row level security;
alter table public.fraud_review_evidence enable row level security;
alter table public.giveaway_eligibility_snapshots enable row level security;
alter table public.giveaway_exclusions enable row level security;
alter table public.winner_verification enable row level security;
alter table public.security_audit_logs enable row level security;

drop policy if exists "Users read own security sessions" on public.security_sessions;
create policy "Users read own security sessions" on public.security_sessions
  for select using (auth.uid()::text = user_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Users manage own social links" on public.connected_social_accounts;
create policy "Users manage own social links" on public.connected_social_accounts
  for select using (auth.uid()::text = user_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Users read own verification" on public.participant_verifications;
create policy "Users read own verification" on public.participant_verifications
  for select using (auth.uid()::text = user_id or public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Public reads eligibility snapshots" on public.giveaway_eligibility_snapshots;
create policy "Public reads eligibility snapshots" on public.giveaway_eligibility_snapshots
  for select using (true);

drop policy if exists "Admins manage fraud cases" on public.fraud_review_cases;
create policy "Admins manage fraud cases" on public.fraud_review_cases
  for select using (auth.uid()::text = user_id or public.has_role(array['admin', 'organizer']::public.user_role[]));

drop policy if exists "Admins read fraud events" on public.fraud_detection_events;
create policy "Admins read fraud events" on public.fraud_detection_events
  for select using (public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Admins read network events" on public.participant_network_events;
create policy "Admins read network events" on public.participant_network_events
  for select using (public.has_role(array['admin']::public.user_role[]));

drop policy if exists "Admins read security audit logs" on public.security_audit_logs;
create policy "Admins read security audit logs" on public.security_audit_logs
  for select using (public.has_role(array['admin']::public.user_role[]));
