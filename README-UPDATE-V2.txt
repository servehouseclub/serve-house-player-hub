PEMBARUAN V2 — JUDUL PAGE & VALIDASI NAMA PEMAIN

1. Replace seluruh isi repository GitHub dengan isi folder ZIP ini.
2. Setelah GitHub Pages deploy, jalankan file `supabase-duplicate-player-name-guard.sql` satu kali di Supabase SQL Editor. File ini hanya memperbarui dua RPC admin; tidak menghapus atau mengubah data pemain/sesi/claim yang sudah ada.
3. Hard refresh website (Ctrl + Shift + R).

Perubahan: judul pada page berlatar terang kini memakai warna hijau gelap agar terbaca. Judul di hero gelap dan profile banner tetap putih. Penambahan/edit nama pemain memeriksa duplikasi tanpa membedakan huruf besar-kecil (trim spasi di awal/akhir). Jika sudah ada, admin mendapat peringatan dan harus menggunakan nama lain. Pemeriksaan juga dilakukan di Supabase RPC agar tidak hanya bergantung pada browser.
