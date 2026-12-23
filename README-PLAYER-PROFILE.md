# Player profile editing

## Supabase setup (one-time)
1. Open Supabase Dashboard → SQL Editor.
2. Run `supabase-player-profile.sql`.
3. No service-role key is needed in the frontend. The app uses the existing Google-authenticated user session.

## Player flow
- Sign in with Google and claim the existing player profile.
- Open **My Profile**.
- Edit the player name and/or choose a JPG, PNG, or WebP avatar (max 3 MB).
- Save changes. The photo is stored in the public `player-avatars` bucket under a folder matching the signed-in user's UUID.
- The avatar is shown in the home leaderboard, all-time standings, claim picker, and player profile. Players without a photo continue to show initials.

The RPC verifies the authenticated user's existing `player_claims` row. It updates only that player's profile and rejects duplicate names case-insensitively. Admin management remains separate.


## Foto profil mandiri (bukan foto Google)
Foto profil komunitas dipilih langsung oleh pemain melalui file picker perangkat (galeri HP atau komputer). Aplikasi tidak membaca `user_metadata.avatar_url` atau foto akun Google. Setelah memilih gambar, pemain melihat preview sebelum menekan Simpan. File diunggah ke Supabase Storage bucket `player-avatars`, lalu URL-nya disimpan di `players.avatar_url` dan dipakai sebagai avatar di semua leaderboard/standing.
