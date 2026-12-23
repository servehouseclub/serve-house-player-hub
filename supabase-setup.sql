-- Serve House Player Hub: Supabase schema and seed data
-- Run this entire file in Supabase SQL Editor.
create table if not exists public.players (
  id text primary key,
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.player_claims (
  user_id uuid primary key references auth.users(id) on delete cascade,
  player_id text not null unique references public.players(id) on delete restrict,
  claimed_at timestamptz not null default now()
);

insert into public.players (id, display_name) values
('aditya-dhanist', 'Aditya Dhanist'),
('agfa', 'Agfa'),
('al', 'Al'),
('andi-arief', 'Andi Arief'),
('bagas-muhammad', 'Bagas Muhammad'),
('bobby-romadhoni', 'Bobby Romadhoni'),
('daafiq-fahmi', 'Daafiq Fahmi'),
('daffa-hakiim', 'Daffa Hakiim'),
('denny-nugrah', 'Denny Nugrah'),
('dominica-frianita', 'Dominica Frianita'),
('hanggar', 'Hanggar'),
('jan', 'Jan'),
('merry-damayanti', 'Merry Damayanti'),
('reza-wardhana', 'Reza Wardhana'),
('widi-zarkis', 'Widi Zarkis'),
('wildan-saputra', 'Wildan Saputra'),
('yohanes-wahyu', 'Yohanes Wahyu')
on conflict (id) do update set display_name = excluded.display_name;

alter table public.players enable row level security;
alter table public.player_claims enable row level security;
-- Public directory is needed for the public leaderboard and claim-name picker.
drop policy if exists "players are publicly readable" on public.players;
create policy "players are publicly readable" on public.players for select to anon, authenticated using (is_active = true);
-- Users can only read their own claim. Claim creation is only through the RPC below.
drop policy if exists "users read own claim" on public.player_claims;
create policy "users read own claim" on public.player_claims for select to authenticated using (auth.uid() = user_id);
revoke all on public.player_claims from anon, authenticated;
grant select on public.player_claims to authenticated;
revoke insert, update, delete on public.players from anon, authenticated;
grant select on public.players to anon, authenticated;

create or replace function public.claim_player_profile(p_player_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'You must be signed in to claim a player profile';
  end if;
  if not exists (select 1 from public.players where id = p_player_id and is_active = true) then
    raise exception 'Player profile not found';
  end if;
  if exists (select 1 from public.player_claims where user_id = v_user_id) then
    raise exception 'This Google account already has a claimed profile';
  end if;
  insert into public.player_claims(user_id, player_id) values (v_user_id, p_player_id);
  return p_player_id;
exception
  when unique_violation then
    raise exception 'This player profile has already been claimed by another account';
end;
$$;
revoke all on function public.claim_player_profile(text) from public, anon;
grant execute on function public.claim_player_profile(text) to authenticated;
