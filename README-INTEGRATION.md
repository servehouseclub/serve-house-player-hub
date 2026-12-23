# Serve House Player Hub — Supabase live data update

This update connects the existing Player Hub UI to the Supabase database populated by `serve-house-historical-migration-UUID.sql`.

## Included changes
- Public Home leaderboard reads `sh_all_time_standings`.
- Player directory and player profiles use UUIDs from the All-Time view.
- Session archive and historical PDLUP standings read from `sh_sessions`, `sh_session_participants`, and `sh_session_standings`.
- All-Time points shown in the UI are only `10 × published sessions attended + 20 × published session wins`.
- Session P remains visible only inside that session's historical standings.
- Session winners tied on P are all displayed as leaders; tied session ranks share the same displayed rank.
- Google profile claim sends the selected Supabase UUID to `claim_player_profile(p_player_id)`.
- Removed the old localStorage/demo-data source from the active application flow.

## Deployment
1. Download and extract the ZIP.
2. Upload/replace all files in the `serve-house-player-hub-main` folder in the existing GitHub repository. Preserve the repository's root layout (the contents of this folder should be at repository root).
3. Commit the changes to the `main` branch and wait for GitHub Pages deployment.
4. Open the site and hard-refresh once. The service-worker cache version has been bumped.

## Supabase requirements
The migration must already have completed successfully and these objects must exist:
- `public.sh_all_time_standings` with columns `player_id`, `full_name`, `display_name`, `sessions_attended`, `sessions_won`, `all_time_points`
- `public.sh_sessions`
- `public.sh_session_participants`
- `public.sh_session_standings`
- `public.player_claims`
- RPC `public.claim_player_profile(p_player_id uuid)` callable by authenticated users

The frontend only uses the publishable/anon key in `supabase-config.js`. Never put a Supabase `service_role` or secret key in frontend files.

## Scope / known limitation
This update is the public read-only data integration plus Google profile claim. It does not yet implement the admin dashboard, match-entry workflow, or match-level records. The historical workbook contains session standings, not individual match pairings/scores, so no individual match records are fabricated. New session admin workflow will be delivered separately with admin-only authorization and RLS.
