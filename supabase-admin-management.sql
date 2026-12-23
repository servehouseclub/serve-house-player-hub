-- Serve House Player Hub: Admin session & player management
-- Run once in Supabase SQL Editor after deploying the matching frontend.
-- All write RPCs independently verify membership in public.admin_users.

create or replace function public.sh_admin_save_session_summary(p_payload jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 v_session_id uuid; v_row jsonb; v_player_id uuid;
 v_games int; v_wins int; v_losses int; v_ties int; v_diff int; v_bonus int; v_points int; v_count int:=0;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 if coalesce(p_payload->>'session_title','')='' or coalesce(p_payload->>'venue','')='' or coalesce(p_payload->>'source_sheet','')='' or p_payload->>'session_date' is null then raise exception 'Session details are incomplete'; end if;
 if jsonb_typeof(p_payload->'rows') <> 'array' or jsonb_array_length(p_payload->'rows')=0 then raise exception 'At least one attendance row is required'; end if;
 if nullif(p_payload->>'session_id','') is not null then
   v_session_id := (p_payload->>'session_id')::uuid;
   update public.sh_sessions set session_title=p_payload->>'session_title', session_date=(p_payload->>'session_date')::timestamptz, venue=p_payload->>'venue', source_sheet=p_payload->>'source_sheet', status='published', published_at=now()
   where id=v_session_id;
   if not found then raise exception 'Session not found'; end if;
 else
   insert into public.sh_sessions(session_title,session_date,venue,source_sheet,status,published_at)
   values(p_payload->>'session_title',(p_payload->>'session_date')::timestamptz,p_payload->>'venue',p_payload->>'source_sheet','published',now())
   on conflict(source_sheet) do update set session_title=excluded.session_title,session_date=excluded.session_date,venue=excluded.venue,status='published',published_at=now()
   returning id into v_session_id;
 end if;
 delete from public.sh_session_standings where session_id=v_session_id;
 delete from public.sh_session_participants where session_id=v_session_id;
 for v_row in select value from jsonb_array_elements(p_payload->'rows') loop
   if coalesce((v_row->>'attended')::boolean,false) then
     v_player_id:=(v_row->>'player_id')::uuid;
     if not exists(select 1 from public.players where id=v_player_id and is_active=true) then raise exception 'Unknown or inactive player: %',v_player_id; end if;
     v_games:=coalesce((v_row->>'games')::int,0); v_wins:=coalesce((v_row->>'wins')::int,0); v_losses:=coalesce((v_row->>'losses')::int,0); v_ties:=coalesce((v_row->>'ties')::int,0);
     v_diff:=coalesce((v_row->>'point_diff')::int,0); v_bonus:=coalesce((v_row->>'bonus_points')::int,0); v_points:=coalesce((v_row->>'session_points')::int,0);
     if v_games<0 or v_wins<0 or v_losses<0 or v_ties<0 or v_games<>v_wins+v_losses+v_ties then raise exception 'Invalid W-L-T totals for player %',v_player_id; end if;
     insert into public.sh_session_participants(session_id,player_id) values(v_session_id,v_player_id);
     insert into public.sh_session_standings(session_id,player_id,games,wins,losses,ties,point_diff,bonus_points,session_points)
     values(v_session_id,v_player_id,v_games,v_wins,v_losses,v_ties,v_diff,v_bonus,v_points);
     v_count:=v_count+1;
   end if;
 end loop;
 return jsonb_build_object('success',true,'session_id',v_session_id,'players',v_count,'status','published');
end; $$;

create or replace function public.sh_admin_delete_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 if not exists(select 1 from public.sh_sessions where id=p_session_id) then raise exception 'Session not found'; end if;
 delete from public.sh_session_standings where session_id=p_session_id;
 delete from public.sh_session_participants where session_id=p_session_id;
 delete from public.sh_sessions where id=p_session_id;
 return jsonb_build_object('success',true,'deleted_session_id',p_session_id);
end; $$;

create or replace function public.sh_admin_list_players()
returns table(player_id uuid, full_name text, display_name text, is_active boolean, linked_email text)
language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 return query
 select p.id,p.full_name,p.display_name,p.is_active,u.email::text
 from public.players p
 left join public.player_claims pc on pc.player_id=p.id
 left join auth.users u on u.id=pc.user_id
 order by p.is_active desc, coalesce(p.display_name,p.full_name);
end; $$;

create or replace function public.sh_admin_update_player(p_player_id uuid,p_full_name text,p_email text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid; v_email text:=nullif(lower(trim(coalesce(p_email,''))), '');
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 if nullif(trim(p_full_name),'') is null then raise exception 'Player name is required'; end if;
 update public.players set full_name=trim(p_full_name),display_name=trim(p_full_name) where id=p_player_id;
 if not found then raise exception 'Player not found'; end if;
 if v_email is null then
   delete from public.player_claims where player_id=p_player_id;
 else
   select id into v_user_id from auth.users where lower(email)=v_email limit 1;
   if v_user_id is null then raise exception 'Email Google tidak ditemukan di Auth. Pastikan pemain sudah pernah login minimal sekali.'; end if;
   -- Move the Google account from any previously claimed profile to this profile.
   delete from public.player_claims where user_id=v_user_id or player_id=p_player_id;
   insert into public.player_claims(player_id,user_id) values(p_player_id,v_user_id);
 end if;
 return jsonb_build_object('success',true,'player_id',p_player_id,'linked_email',v_email);
end; $$;

create or replace function public.sh_admin_set_player_active(p_player_id uuid,p_is_active boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 update public.players set is_active=p_is_active where id=p_player_id;
 if not found then raise exception 'Player not found'; end if;
 if not p_is_active then delete from public.player_claims where player_id=p_player_id; end if;
 return jsonb_build_object('success',true,'player_id',p_player_id,'is_active',p_is_active);
end; $$;

revoke all on function public.sh_admin_save_session_summary(jsonb) from public, anon;
revoke all on function public.sh_admin_delete_session(uuid) from public, anon;
revoke all on function public.sh_admin_list_players() from public, anon;
revoke all on function public.sh_admin_update_player(uuid,text,text) from public, anon;
revoke all on function public.sh_admin_set_player_active(uuid,boolean) from public, anon;
grant execute on function public.sh_admin_save_session_summary(jsonb) to authenticated;
grant execute on function public.sh_admin_delete_session(uuid) to authenticated;
grant execute on function public.sh_admin_list_players() to authenticated;
grant execute on function public.sh_admin_update_player(uuid,text,text) to authenticated;
grant execute on function public.sh_admin_set_player_active(uuid,boolean) to authenticated;
