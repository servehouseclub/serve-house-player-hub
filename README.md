# Serve House Player Hub — MVP Prototype

## Yang sudah tersedia
- Responsive mobile-first dashboard.
- Navigasi Home, Players, Sessions, My Profile, Admin.
- Data demo pemain, leaderboard berdasarkan total wins, statistik W/L/D dan win rate.
- Arsip sesi dan contoh session standing.
- Form membuat sesi.
- Upload `.xlsx`, `.xls`, atau `.csv` untuk membaca sheet pertama dan menampilkan preview.
- Menyimpan file import sebagai draft lokal (belum memetakan/mempublikasikan statistik PDLUP).
- Export backup JSON dan reset data demo.
- PWA manifest + service worker untuk instalasi pada hosting HTTPS.

## Batasan prototype ini
- Data disimpan di localStorage browser, bukan Supabase. Data tidak sinkron antar HP/laptop.
- Login, role admin, RLS, dan profil privat belum diimplementasikan.
- Parser Excel belum memetakan kolom PDLUP. Perlu contoh export asli untuk membangun mapping yang aman.
- Angka demo bukan data Serve House yang sebenarnya.
- Statistik total match komunitas di Home saat ini estimasi dari total match individual dibagi dua; perlu diperbaiki setelah struktur export PDLUP diketahui.
- PDLUP rating history belum dibuat karena perlu mengetahui kolom rating dalam export.

## Menjalankan lokal
Bisa dibuka langsung dengan `index.html` untuk mencoba UI dan fitur lokal. Untuk service worker/PWA install, jalankan melalui HTTPS atau localhost.

Contoh:
```bash
python -m http.server 8000
```
Lalu buka `http://localhost:8000`.

## Langkah berikutnya
1. Kirim satu contoh export Excel PDLUP.
2. Petakan kolom pemain, pertandingan, hasil, skor, dan rating.
3. Ganti localStorage dengan Supabase + Auth + RLS.
4. Deploy ke hosting HTTPS agar bisa di-install di Android.


## Pemisahan akses (prototype)

Versi player-facing hanya berisi halaman Home, Players, Sessions, dan My Profile. Menu upload PDLUP, pembuatan sesi, backup, dan reset demo telah dikeluarkan dari tampilan pemain. Ini baru pemisahan UI, belum kontrol keamanan. Portal admin terpisah dan pembatasan upload yang benar harus dibuat bersama backend, autentikasi, serta role-based access/RLS (misalnya Supabase) sebelum dipublikasikan. Jangan mengandalkan URL tersembunyi atau menu yang disembunyikan sebagai proteksi admin.
