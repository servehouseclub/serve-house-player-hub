# Serve House Player Hub — December 2026 Recap

Static PWA dashboard for Serve House Tennis Social Club.

## Real data imported
Source: `Recap Match Serve House December.xlsx`

Included PDLUP sessions:
- 11 Dec 2026, 21:00–23:00 — Terre Arena
- 12 Dec 2026, 07:00–09:00 — Rekket Space
- 17 Dec 2026, 06:00–08:00 — Terre Arena

Summary:
- 3 sessions
- 17 unique players
- 112 player-games
- 28 doubles matches

Player totals combine W/L/T, G, point difference, compensation (+M), and session points (P) across the available sessions. The sum of P is displayed as total session points; it is not a progressive PDLUP rating.

## Data limitations
The workbook contains session-level player standings, not individual match pairings, per-match scores, or a chronological W/L sequence. The app therefore does not invent match-by-match history or recent form. It displays session breakdowns instead.

## Deploy
Upload the contents of this folder to the root of the `serve-house-player-hub` GitHub repository and overwrite files with matching names. GitHub Pages will redeploy automatically.

This is a static demo PWA using browser local storage. It does not yet have a shared database, player login, or protected admin portal.


## December 2026 real recap (v7)
This build includes the real PDLUP recap from `Recap Match Serve House December.xlsx` for 11, 12, and 17 December 2026. It contains 17 unique players, 3 sessions, 28 doubles matches, and 112 player-games. The app uses a new localStorage namespace (`v3`) and service-worker cache (`v7`) so older demo data cannot override the current recap. All interface typography is Poppins, and the hero uses the Serve House group-play photo.


## All-Time Community Standing
Leaderboard is ranked by cumulative Serve House community points: attendance +10 per session, win +20 per match, loss +5 per match, and session MVP +10. The current PDLUP recap does not identify session MVPs, so MVP bonuses remain zero until that information is supplied. Tie-breakers: wins, win rate, games played, then player name.

## Google login + instant profile claim (Supabase)

The public Home, Players and Sessions pages remain publicly viewable. Google login is required only for **My Profile**. A signed-in member can instantly claim one of the existing player names; a player row can only be claimed by one Google account, and each Google account can claim only one player row. If a wrong profile is claimed, an admin must correct it in Supabase SQL (there is intentionally no self-service transfer).

### 1. Create Supabase project
1. Create a project at https://supabase.com/dashboard.
2. In Project Settings → API, copy the Project URL and the **anon/publishable key**.
3. Edit `supabase-config.js` and replace the two `PASTE_...` values. These are browser-safe public values. **Never put a service_role key in this repository.**

### 2. Create tables and claim function
1. Open Supabase → SQL Editor → New query.
2. Paste/run the full contents of `supabase-setup.sql`.
3. Confirm the `players` table contains the 17 seeded player names and `player_claims` is empty.

### 3. Enable Google provider
1. In Google Cloud Console, create/configure an OAuth 2.0 Web application client.
2. Add the Supabase Auth callback URL shown in Supabase → Authentication → Providers → Google to Google's **Authorized redirect URIs**.
3. Copy the Google Client ID and Client Secret into Supabase → Authentication → Providers → Google and enable the provider.
4. In Supabase → Authentication → URL Configuration, set Site URL to `https://servehouseclub.github.io` and add `https://servehouseclub.github.io/serve-house-player-hub/` to Redirect URLs.
5. In Supabase Auth → Providers, ensure Google is enabled.

### 4. Deploy and test
Upload all files including `supabase-config.js` and `supabase-setup.sql` to the GitHub repository. Test in a private/incognito browser: public leaderboard should open without login; My Profile should prompt Google login; after login choose a player name; return to My Profile and verify it shows the claimed player. Sign in with a second Google account and confirm the same player cannot be claimed twice.

### Security notes
- The browser uses only the Supabase anon/publishable key; RLS protects claim records.
- `claim_player_profile()` is the only permitted way to create claims. Database uniqueness constraints prevent duplicate claims even if two people click simultaneously.
- Instant claiming cannot prove a person's real-world identity. Anyone who signs in first could claim a different person's name. For a real club deployment, use a one-time invite code or admin-assisted recovery if this risk is unacceptable.
- The current leaderboard/statistics data remains bundled in the public static app. Do not place private contact details or secrets in the repository. Supabase currently secures account-to-player ownership, not the public recap dataset.

## Matchmaker Phase 1
See `README-MATCHMAKER-PHASE1.md`. Run `supabase-matchmaker-phase1.sql` in Supabase SQL Editor to add the tournament tables and RLS policies. This is additive and leaves existing Player Hub tables untouched.
