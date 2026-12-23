# Serve House Player Hub — Admin Management

This update adds admin-only controls for editing/deleting published sessions and correcting player profile claims.

## 1. Deploy frontend
1. Extract the ZIP.
2. Upload the contents of `serve-house-player-hub-main/` to the root of the existing GitHub repository, replacing matching files.
3. Commit to `main`, wait for GitHub Pages, then hard-refresh the site (`Ctrl + Shift + R`).

## 2. Run the Supabase migration
1. Open Supabase Dashboard → SQL Editor → New query.
2. Open and run `supabase-admin-management.sql`.
3. This is a safe additive/replacement migration. It does not delete historical data, player IDs, Google Auth users, admin membership, or claims.
4. Do not run the old `supabase-setup.sql` again.

## 3. Session controls
- Admin Workspace → Edit atau hapus sesi published.
- **Edit** loads the saved participants and statistics into the form. Saving replaces the session recap in one transaction.
- **Hapus** deletes that session and its participant/standing rows. It does not delete player profiles.

## 4. Player & claim controls
- Admin Workspace → Kelola profil & klaim akun.
- Update the player name and enter the correct Google account email, then choose **Simpan**.
- If that Google account was linked to another player profile, the claim is moved to the selected profile automatically.
- Leave the email blank and choose **Simpan** or **Lepas klaim** to release the current claim. The profile and historical records remain.
- **Nonaktifkan** is a soft-delete: the profile is removed from active public player rankings and its claim is released, while historical session records remain. It can be activated again.

The email must belong to a Google account that has already signed in to this Supabase project at least once, so it exists in `auth.users`.

## Security
Every write/list RPC checks `auth.uid()` against `public.admin_users` on the server. The service-role key is never used in the browser. Do not manually delete rows from `players` for players with historical records; use the nonaktifkan action instead.


## Admin workspace navigation (December 2026)
The Admin Workspace is divided into three tabs:
- Input sesi: create and publish a session recap.
- Kelola sesi: search, edit, or delete published sessions.
- Kelola pemain: search profiles, update names/Google account email, release claims, and activate/deactivate profiles.

Search fields are available in the session and player management tabs. Switching tabs keeps the tasks separate so the admin page does not become one very long list.
