-- SERVE HOUSE MATCHMAKER · PHASE 1
-- Run in Supabase SQL Editor. Additive migration: does not alter existing Player Hub tables.
create extension if not exists pgcrypto;

create table if not exists public.sh_tm_tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 100),
  format text not null check (format in ('americano_singles','americano_doubles')),
  scheduled_at timestamptz not null,
  court_count integer not null default 1 check (court_count between 1 and 12),
  planned_rounds integer not null default 5 check (planned_rounds between 1 and 20),
  scoring_type text not null default 'points' check (scoring_type = 'points'),
  target_points integer null check (target_points is null or target_points in (16,21,24,32)),
  status text not null default 'ready' check (status in ('ready','ongoing','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sh_tm_tournament_players (
  tournament_id uuid not null references public.sh_tm_tournaments(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete restrict,
  status text not null default 'active' check (status in ('active','withdrawn')),
  joined_at timestamptz not null default now(),
  primary key (tournament_id, player_id)
);

create table if not exists public.sh_tm_rounds (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.sh_tm_tournaments(id) on delete cascade,
  round_number integer not null check (round_number > 0),
  status text not null default 'scheduled' check (status in ('scheduled','completed')),
  bye_player_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (tournament_id, round_number)
);

create table if not exists public.sh_tm_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.sh_tm_tournaments(id) on delete cascade,
  round_id uuid not null references public.sh_tm_rounds(id) on delete cascade,
  court_number integer not null check (court_number > 0),
  score_a integer null check (score_a is null or score_a >= 0),
  score_b integer null check (score_b is null or score_b >= 0),
  status text not null default 'scheduled' check (status in ('scheduled','completed','void')),
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  unique (round_id, court_number)
);

create table if not exists public.sh_tm_match_players (
  match_id uuid not null references public.sh_tm_matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete restrict,
  side smallint not null check (side in (1,2)),
  primary key (match_id, player_id)
);

create index if not exists sh_tm_tournaments_scheduled_idx on public.sh_tm_tournaments(scheduled_at desc);
create index if not exists sh_tm_rounds_tournament_idx on public.sh_tm_rounds(tournament_id, round_number);
create index if not exists sh_tm_matches_tournament_idx on public.sh_tm_matches(tournament_id, round_id);
create index if not exists sh_tm_match_players_player_idx on public.sh_tm_match_players(player_id);

alter table public.sh_tm_tournaments enable row level security;
alter table public.sh_tm_tournament_players enable row level security;
alter table public.sh_tm_rounds enable row level security;
alter table public.sh_tm_matches enable row level security;
alter table public.sh_tm_match_players enable row level security;

-- Public read; only users in admin_users can create or change tournament data.
drop policy if exists "tm public read tournaments" on public.sh_tm_tournaments;
create policy "tm public read tournaments" on public.sh_tm_tournaments for select using (true);
drop policy if exists "tm admin insert tournaments" on public.sh_tm_tournaments;
create policy "tm admin insert tournaments" on public.sh_tm_tournaments for insert with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()) and created_by = auth.uid());
drop policy if exists "tm admin update tournaments" on public.sh_tm_tournaments;
create policy "tm admin update tournaments" on public.sh_tm_tournaments for update using (exists(select 1 from public.admin_users a where a.user_id = auth.uid())) with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));
drop policy if exists "tm admin delete tournaments" on public.sh_tm_tournaments;
create policy "tm admin delete tournaments" on public.sh_tm_tournaments for delete using (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "tm public read participants" on public.sh_tm_tournament_players;
create policy "tm public read participants" on public.sh_tm_tournament_players for select using (true);
drop policy if exists "tm admin manage participants" on public.sh_tm_tournament_players;
create policy "tm admin manage participants" on public.sh_tm_tournament_players for all using (exists(select 1 from public.admin_users a where a.user_id = auth.uid())) with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "tm public read rounds" on public.sh_tm_rounds;
create policy "tm public read rounds" on public.sh_tm_rounds for select using (true);
drop policy if exists "tm admin manage rounds" on public.sh_tm_rounds;
create policy "tm admin manage rounds" on public.sh_tm_rounds for all using (exists(select 1 from public.admin_users a where a.user_id = auth.uid())) with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "tm public read matches" on public.sh_tm_matches;
create policy "tm public read matches" on public.sh_tm_matches for select using (true);
drop policy if exists "tm admin manage matches" on public.sh_tm_matches;
create policy "tm admin manage matches" on public.sh_tm_matches for all using (exists(select 1 from public.admin_users a where a.user_id = auth.uid())) with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "tm public read match players" on public.sh_tm_match_players;
create policy "tm public read match players" on public.sh_tm_match_players for select using (true);
drop policy if exists "tm admin manage match players" on public.sh_tm_match_players;
create policy "tm admin manage match players" on public.sh_tm_match_players for all using (exists(select 1 from public.admin_users a where a.user_id = auth.uid())) with check (exists(select 1 from public.admin_users a where a.user_id = auth.uid()));

grant select on public.sh_tm_tournaments, public.sh_tm_tournament_players, public.sh_tm_rounds, public.sh_tm_matches, public.sh_tm_match_players to anon, authenticated;
grant insert, update, delete on public.sh_tm_tournaments, public.sh_tm_tournament_players, public.sh_tm_rounds, public.sh_tm_matches, public.sh_tm_match_players to authenticated;

-- Prevent a player from being assigned to two different matches in the same round.
create or replace function public.sh_tm_prevent_duplicate_round_player()
returns trigger language plpgsql set search_path = '' as $$
declare v_round_id uuid;
begin
  select m.round_id into v_round_id from public.sh_tm_matches m where m.id = new.match_id;
  if exists (
    select 1
    from public.sh_tm_match_players mp
    join public.sh_tm_matches m on m.id = mp.match_id
    where mp.player_id = new.player_id
      and m.round_id = v_round_id
      and mp.match_id <> new.match_id
  ) then
    raise exception 'Player already assigned to another match in this round';
  end if;
  return new;
end;
$$;
drop trigger if exists sh_tm_unique_player_per_round on public.sh_tm_match_players;
create trigger sh_tm_unique_player_per_round
before insert or update of match_id, player_id on public.sh_tm_match_players
for each row execute function public.sh_tm_prevent_duplicate_round_player();


-- Correct Mexicano scoring: no fixed total points per match.
-- Scores are independent actual values (e.g. 1-3, 7-5, 0-0).
alter table public.sh_tm_tournaments
  drop constraint if exists sh_tm_tournaments_target_points_check;
update public.sh_tm_tournaments set target_points = null where target_points is not null;
alter table public.sh_tm_tournaments
  add constraint sh_tm_tournaments_target_points_check
  check (target_points is null);
