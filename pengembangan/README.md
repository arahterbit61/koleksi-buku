# Pengembangan Koleksi Buku

Folder ini berisi kode sumber dan alat uji aplikasi Koleksi Buku. Website yang tayang memakai file hasil build di folder utama repo (`index.html`, `sw.js`, `config.js`). Folder ini tidak ikut dipakai website.

Data uji di `uji/data/` adalah daftar buku asli (yang memang publik di website), tetapi nama peminjam dan catatan sudah diganti nama samaran. Jangan pernah mengunggah data asli dari tab Koleksi atau Wishlist ke repo ini, karena repo ini publik.

## Isi

| Jalur | Isi |
|---|---|
| `../Code.gs` | Kode Apps Script (satu-satunya salinan, di folder utama repo) |
| `src/app.js` | Logika aplikasi |
| `src/ui.html` | Struktur halaman, dialog dan menu |
| `src/style.css` | Tampilan, termasuk mode gelap dan ukuran HP |
| `src/sw.js` | Service worker. Naikkan `VERSI` setiap mengunggah perubahan |
| `src/config.js` | Contoh config kosong. Config asli ada di `../config.js` |
| `build.py` | Menggabungkan `src/` menjadi `out/index.html` |
| `jalankan_uji.sh` | Build lalu jalankan semua uji |
| `uji/mock_gas.js` | Tiruan layanan Google (SpreadsheetApp, CacheService dan lain-lain) supaya `Code.gs` asli bisa diuji di Node |
| `uji/test_gas.js`, `test_gas2.js`, `test_wish.js` | Uji Apps Script: data, kunci pemilik, cover, wishlist, kebocoran data |
| `uji/server.js` | Server tiruan script.google.com (port 8099), termasuk pengalihan 302 seperti aslinya |
| `uji/e2e.py`, `e2e_wish.py` | Uji browser (Playwright): pengunjung, pemilik, HP, offline, wishlist |
| `uji/scan.py` | Pemindai tata letak: 11 ukuran layar × semua buku, mencari cover menimpa judul dan sejenisnya |
| `uji/shot.py` | Tangkapan layar dashboard dengan data contoh |

## Build dan uji

```bash
cd pengembangan
./jalankan_uji.sh cepat   # build + uji Apps Script saja
./jalankan_uji.sh         # + uji browser (butuh: pip install playwright && python3 -m playwright install chromium)
```

Kalau jaringan memblokir books.google.com atau Google Fonts, uji browser akan melaporkan galat konsol dari dua host itu. Itu bukan kesalahan aplikasi.

## Memasang perubahan

1. **Apps Script**, kalau `Code.gs` berubah:
   1. Unggah `Code.gs` ke GitHub.
   2. Buka editor Apps Script dari Google Sheet (Ekstensi › Apps Script), ganti seluruh isinya, lalu simpan.
   3. Buka Terapkan › Kelola deployment › ikon pensil pada deployment aktif › Versi: **Versi baru** › Terapkan. URL tetap sama, jadi `config.js` tidak perlu diubah.
   4. Pasang server dulu, baru aplikasinya, supaya aplikasi baru tidak memanggil aksi yang belum ada.
2. **Aplikasi**:
   1. `python3 build.py`.
   2. Salin `out/index.html` ke `../index.html` dan `src/sw.js` ke `../sw.js`, setelah `VERSI` dinaikkan.
   3. Unggah ke GitHub. GitHub Pages memperbarui website dalam sekitar 1 menit.

Versi terakhir saat folder ini dibuat (22 Desember 2026): deployment Apps Script versi 5, service worker `koleksi-buku-v6`.

## Catatan penting

- Kunci Google Books (`BOOKS_KEY`) dan kunci pemilik (`KUNCI_SALT`/`KUNCI_HASH`) hanya ada di Script Properties milik pemilik. Jangan pernah dimasukkan ke kode, repo atau template.
- Pengunjung hanya menerima kolom publik buku. Wishlist, peminjam, tanggal pinjam, catatan dan status cek cover hanya dikirim ke pemilik.
- `siapkanData()` menyalin dari Sheet1 yang punya kolom "Judul Buku". Untuk template yang dijual, perlu jalur "mulai dari Sheet kosong".

## Cover dari foto sendiri

Cover buatan sendiri disimpan di `../covers/` dengan nama `<id>-<8 huruf kode isi>.jpg`, misalnya `b011-ae589169.jpg`, lebar paling besar 400px. Service worker menyimpan gambar dari alamat sendiri secara permanen. Jadi kalau sebuah cover diganti, buat file dengan nama baru (kodenya otomatis berubah karena isinya beda), lalu tulis alamat barunya di kolom Cover dengan Cek Cover = `Manual`.
