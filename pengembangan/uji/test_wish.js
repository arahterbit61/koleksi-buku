const { makeEnv } = require('./mock_gas');
const assert = require('assert');
const raw = require('./data/sheet1_contoh.json');
const rows = raw.map(r => { const x = r.slice(); while (x.length < 8) x.push(''); return x; });
const ok = (c, m) => { assert(c, m); console.log('ok -', m); };
const env = makeEnv(rows);
const C = env.ctx;
C.siapkanData(); env.nextPrompt = 'rak-buku-rahasia-2026'; C.aturKunci();
const K = 'rak-buku-rahasia-2026';
const tab = n => env.sheets.find(s => s.getName() === n);

let g = env.get();
ok(g.ok && g.buku.length === 73 && !('wish' in g), 'GET: tanpa tab Wishlist tetap jalan, wishlist tidak dikirim ke pengunjung');
ok(!tab('Wishlist'), 'membaca tidak membuat tab Wishlist');
let s = env.post({ aksi: 'semua', kunci: K });
ok(s.ok && s.wish.length === 0, 'semua: wish kosong');

let p = env.post({ aksi: 'simpanWish', kunci: K, wish: { judul: 'Laskar Pelangi', penulis: 'Andrea Hirata', kategori: 'Novel', prioritas: 'Tinggi', harga: 'Rp 89.000', link: 'https://toko.contoh/laskar', catatan: 'cari edisi hardcover', cover: 'https://img.contoh/a.jpg', cekCover: 'Dipilih' } });
ok(p.ok && /^w/.test(p.wish.id) && p.wish.harga === '89000' && p.wish.prioritas === 'Tinggi', 'simpanWish: item baru, harga jadi angka');
ok(tab('Wishlist') && tab('Wishlist')._data[0].join() === 'id,Judul Buku,Penulis,Kategori,Prioritas,Perkiraan Harga,Link Toko,Catatan,Cover,Google Books,Cek Cover,Dibuat,Diubah', 'tab Wishlist dibuat dengan kolom yang benar');
const w1 = p.wish;
p = env.post({ aksi: 'simpanWish', kunci: K, wish: { judul: '=HYPERLINK("x")', link: 'javascript:alert(1)', prioritas: 'Aneh', harga: '89.000,50' } });
ok(p.ok && p.wish.link === '' && p.wish.prioritas === 'Sedang' && p.wish.harga === '89000', 'link tak aman ditolak, prioritas tak dikenal → Sedang, sen dibuang');
ok(!tab('Wishlist')._data.some(r => String(r[1]).startsWith('#FORMULA')), 'judul berawalan = tidak jadi rumus');
const w2 = p.wish;
ok(env.post({ aksi: 'simpanWish', kunci: K, wish: { judul: '' } }).galat === 'judul_kosong', 'judul kosong ditolak');
ok(env.post({ aksi: 'simpanWish', kunci: 'salah-salah-salah', wish: { judul: 'x' } }).galat === 'kunci_salah', 'butuh kunci pemilik');
p = env.post({ aksi: 'simpanWish', kunci: K, wish: { ...w1, prioritas: 'Rendah' } });
ok(p.wish.id === w1.id && p.wish.prioritas === 'Rendah' && p.wish.dibuat === w1.dibuat && tab('Wishlist')._data.length === 3, 'ubah item: baris yang sama, tanggal dibuat tetap');

g = env.get();
ok(!('wish' in g) && !JSON.stringify(g).match(/Laskar|HYPERLINK|hardcover|89000|toko\.contoh/), 'katalog publik: wishlist sama sekali tidak dikirim (judul, harga, link, catatan)');
ok(env.post({ aksi: 'semua', kunci: K }).wish.length === 2, 'pemilik tetap menerima wishlist lengkap');
ok(g.buku.length === 73, 'jumlah koleksi tidak bertambah karena wishlist');

// sudah dibeli
const nKol = env.post({ aksi: 'semua', kunci: K }).buku.length;
p = env.post({ aksi: 'beli', kunci: K, id: w1.id });
ok(p.ok && p.buku && p.buku.judul === 'Laskar Pelangi' && p.buku.status === 'Belum' && p.buku.cover === 'https://img.contoh/a.jpg' && p.buku.no === 74, 'beli: masuk Koleksi sebagai Belum dibaca, nomor 74, cover ikut');
ok(p.buku.catatan === '' && p.wish.id === w1.id, 'beli: catatan wishlist tidak ikut, salinan item dikembalikan');
s = env.post({ aksi: 'semua', kunci: K });
ok(s.buku.length === nKol + 1 && s.wish.length === 1 && s.wish[0].id === w2.id, 'beli: koleksi +1, wishlist -1');
// urungkan
const r = env.post({ aksi: 'batalBeli', kunci: K, bukuId: p.buku.id, wish: p.wish });
s = env.post({ aksi: 'semua', kunci: K });
ok(r.ok && s.buku.length === nKol && s.wish.length === 2 && s.wish.some(w => w.id === w1.id && w.dibuat === w1.dibuat && w.catatan === 'cari edisi hardcover'), 'urungkan beli: buku keluar lagi, item kembali utuh');
ok(env.post({ aksi: 'beli', kunci: K, id: 'w-tidak-ada' }).galat === 'wish_tidak_ada', 'beli item yang tidak ada: galat jelas');

// hapus + pulihkan
p = env.post({ aksi: 'hapusWish', kunci: K, id: w2.id });
ok(p.ok && env.post({ aksi: 'semua', kunci: K }).wish.length === 1, 'hapusWish');
p = env.post({ aksi: 'simpanWish', kunci: K, wish: p.wish });
ok(p.ok && p.wish.id === w2.id && env.post({ aksi: 'semua', kunci: K }).wish.length === 2, 'pulihkan dengan id yang sama');

// tab Wishlist rusak tidak boleh mematikan koleksi
tab('Wishlist')._data[0][0] = 'ID salah';
env.cache && Object.keys(env.cache).forEach(k => delete env.cache[k]);
g = env.get();
ok(g.ok && g.buku.length === 73, 'tab Wishlist rusak: koleksi tetap tampil');
ok(env.post({ aksi: 'semua', kunci: K }).ok, 'tab Wishlist rusak: mode pemilik tetap jalan');
ok(env.post({ aksi: 'simpanWish', kunci: K, wish: { judul: 'x' } }).galat === 'kolom_wishlist_hilang', 'tab Wishlist rusak: simpan menolak dengan galat jelas');
console.log('SEMUA LULUS');
