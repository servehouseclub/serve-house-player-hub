# Serve House Player Hub — Admin Summary Entry

This package adds an admin-only session recap form using the confirmed workflow: enter final per-player summary rows (G, W, L, T, DIFF, +M, P). It does not create individual match records.

## Deploy frontend
1. Extract this ZIP.
2. Upload the contents of `serve-house-player-hub-main/` to the root of the existing GitHub repository, replacing matching files.
3. Commit to `main`, wait for GitHub Pages, then hard-refresh.

## Enable admin functions
1. Supabase Dashboard → SQL Editor → New query.
2. Run `supabase-admin-summary-entry.sql` from this package.
3. Confirm your Google user remains in `public.admin_users`. The SQL does not remove historical rows, player IDs, claims, or admins.

## Use
Sign in with the Google account registered in `admin_users`. The Admin button appears only for that account. Create a session, enter a unique Source key, choose attendees, and enter each player's final summary. G must equal W + L + T. Saving publishes the session. Reusing a Source key updates that same session's recap rather than duplicating it.

## Security
Both RPC functions verify `auth.uid()` against `public.admin_users` server-side. Do not expose service-role keys in the browser. The public leaderboard remains read-only.
