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
