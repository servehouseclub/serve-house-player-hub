# Serve House Player Hub — visual refresh

A responsive, static PWA prototype for Serve House Tennis Social Club.

## What's changed
- Visual identity refreshed to match the supplied Serve House logo: forest green, warm ivory, muted sage and restrained champagne accents.
- Serve House monogram added to the header; custom app icon updated.
- Editorial typography, quieter tennis-court linework and subtle tennis-ball motif.
- Individual player cards open each player's own profile.
- Demo dataset replaced with the supplied PDLUP leaderboard screenshot for **Friday Night Rally / Double Jumat 11/12**, 11 Dec 2026, 21:00–23:00, Terre Arena, Mexicano.
- Includes six players, G, W-L-T, Diff, +M where visible, points where visible, and recent form inferred from visible green/red markers.
- PDLUP values obscured by the phone overlay are intentionally left blank rather than guessed.

## Run locally
From this folder:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Important data notes
- The current dataset contains only one supplied session. Player totals shown are therefore this session's figures, not full community all-time totals.
- The screenshot shows Bobby Romadhoni as Tournament Champion. The first two PDLUP point values are obscured and left blank.
- The green/red recent-form dots are transcribed from the visible screenshot; they are not a substitute for the raw PDLUP export.
- This prototype uses browser localStorage and is not connected to Supabase or a shared database. It has no real authentication or role-based security.
- Before treating it as the official player hub, connect a secured backend and import the original PDLUP export file (Excel/CSV) so the complete source data can be validated.


## App icon update
The installed app icon now uses the supplied Serve House SH monogram artwork. PWA icon assets: `icon-192.png`, `icon-512.png`, and `apple-touch-icon.png`. The service worker cache is bumped to `serve-house-v5`.
