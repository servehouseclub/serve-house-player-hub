-- Serve House Player Hub: case-insensitive duplicate player-name protection
-- Run once in Supabase SQL Editor after deploying the matching frontend.
-- Existing player records and claims are not modified.

create or replace function public.sh_admin_add_player(p_full_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text := trim(coalesce(p_full_name, ''));
begin
  if auth.uid() is null or not exists (select 1 from public.admin_users where user_id = auth.uid()) then
    raise exception 'Admin access required';
  end if;
  if v_name = '' then raise exception 'Nama pemain wajib diisi'; end if;
  if exists (select 1 from public.players p where lower(trim(p.full_name)) = lower(v_name)) then
    raise exception 'Nama pemain sudah ada. Gunakan nama lain.';
  end if;
  insert into public.players(full_name, display_name, is_active)
  values (v_name, v_name, true) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.sh_admin_update_player(
  p_player_id uuid, p_full_name text, p_email text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_name text := trim(coalesce(p_full_name, ''));
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if auth.uid() is null or not exists (select 1 from public.admin_users where user_id = auth.uid()) then
    raise exception 'Admin access required';
  end if;
  if v_name = '' then raise exception 'Nama pemain wajib diisi'; end if;
  if exists (select 1 from public.players p where p.id <> p_player_id and lower(trim(p.full_name)) = lower(v_name)) then
    raise exception 'Nama pemain sudah ada. Gunakan nama lain.';
  end if;
  update public.players set full_name = v_name, display_name = v_name where id = p_player_id;
  if not found then raise exception 'Player not found'; end if;
  if v_email is null then
    delete from public.player_claims where player_id = p_player_id;
  else
    select id into v_user_id from auth.users where lower(email) = v_email limit 1;
    if v_user_id is null then raise exception 'Email Google tidak ditemukan di Auth. Pastikan pemain sudah pernah login minimal sekali.'; end if;
    delete from public.player_claims where user_id = v_user_id or player_id = p_player_id;
    insert into public.player_claims(player_id, user_id) values (p_player_id, v_user_id);
  end if;
  return jsonb_build_object('success', true, 'player_id', p_player_id, 'linked_email', v_email);
end; $$;

revoke all on function public.sh_admin_add_player(text) from public, anon;
revoke all on function public.sh_admin_update_player(uuid, text, text) from public, anon;
grant execute on function public.sh_admin_add_player(text) to authenticated;
grant execute on function public.sh_admin_update_player(uuid, text, text) to authenticated;
