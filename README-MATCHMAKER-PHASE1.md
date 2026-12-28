# Serve House Matchmaker — Phase 1

## Included
- Tournament Center page integrated into the existing Player Hub.
- Americano Singles and Doubles tournament setup.
- Active-player selection, court count, planned rounds and Point Scoring targets (16/21/24/32/undefined).
- Round 1 generation, score entry, tournament standings and next-round generation.
- Public read access; create/update/delete restricted by `admin_users` RLS.

## Supabase setup
1. Open Supabase → SQL Editor.
2. Run `supabase-matchmaker-phase1.sql` once.
3. Confirm the existing signed-in admin is still present in `public.admin_users`.
4. Deploy the full folder to the existing GitHub Pages repository.

## Phase 1 behavior
- Doubles Americano assigns four players per court. The pairing generator searches shuffled candidate draws to reduce repeated partners and opponents based on prior rounds.
- Singles Americano assigns two players per court and prioritizes players with fewer played matches; prior opponents are avoided where possible.
- Players who cannot fit on the available courts are recorded as a bye on the round.
- Fixed-target Point Scoring requires `score A + score B = target`. Undefined Amount accepts any non-tied score.
- Doubles players each receive their team's score. Singles players receive their own score.
- Round N+1 is enabled only after every match in the current round is completed.

## Current limitations / next phase
- This first delivery supports Point Scoring only. Normal Scoring and Games & Sets are shown as future options and disabled.
- Mexicano, KOTH, team formats and mixed formats are not active yet.
- Round generation is a practical heuristic, not a proof of globally optimal rotation. Review the draw before play; admin-side manual pairing editor and stronger schedule optimizer are planned next.
- Score ties are not accepted in Phase 1.
- Player roster edits after the first round and tournament cancellation/completion controls are planned for a later iteration.
