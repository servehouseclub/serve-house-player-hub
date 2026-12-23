-- SERVE HOUSE PLAYER HUB: ADMIN SUMMARY ENTRY
-- Run once in Supabase SQL Editor. Does not delete or modify historical records.

create or replace function public.sh_admin_add_player(p_full_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 if nullif(trim(p_full_name),'') is null then raise exception 'Player name is required'; end if;
 insert into public.players(full_name,display_name,is_active) values(trim(p_full_name),trim(p_full_name),true) returning id into v_id;
 return v_id;
end; $$;

create or replace function public.sh_admin_save_session_summary(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session_id uuid; v_row jsonb; v_player_id uuid; v_games int; v_wins int; v_losses int; v_ties int; v_diff int; v_bonus int; v_points int; v_count int:=0;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Admin access required'; end if;
 if coalesce(p_payload->>'session_title','')='' or coalesce(p_payload->>'venue','')='' or coalesce(p_payload->>'source_sheet','')='' or p_payload->>'session_date' is null then raise exception 'Session details are incomplete'; end if;
 if jsonb_typeof(p_payload->'rows') <> 'array' or jsonb_array_length(p_payload->'rows')=0 then raise exception 'At least one attendance row is required'; end if;
 insert into public.sh_sessions(session_title,session_date,venue,source_sheet,status,published_at)
 values(p_payload->>'session_title',(p_payload->>'session_date')::timestamptz,p_payload->>'venue',p_payload->>'source_sheet','published',now())
 on conflict(source_sheet) do update set session_title=excluded.session_title,session_date=excluded.session_date,venue=excluded.venue,status='published',published_at=now()
 returning id into v_session_id;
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

revoke all on function public.sh_admin_add_player(text) from public, anon;
revoke all on function public.sh_admin_save_session_summary(jsonb) from public, anon;
grant execute on function public.sh_admin_add_player(text) to authenticated;
grant execute on function public.sh_admin_save_session_summary(jsonb) to authenticated;

-- The frontend checks admin_users membership; these RPCs independently enforce it server-side.
-- Enable RLS on admin_users and allow a signed-in user to read only their own admin row.
alter table public.admin_users enable row level security;
drop policy if exists "Admins can read own admin membership" on public.admin_users;
create policy "Admins can read own admin membership" on public.admin_users for select to authenticated using (user_id=auth.uid());
