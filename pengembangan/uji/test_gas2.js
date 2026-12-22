const { makeEnv } = require('./mock_gas');
const assert = require('assert');
const raw = require('./data/sheet1_contoh.json');
const rows = raw.map(r => { const x = r.slice(); while (x.length < 8) x.push(''); return x; });
const ok = (c, m) => { assert(c, m); console.log('ok -', m); };
const vol = (id, title, authors, img = true, subtitle) => ({ id, volumeInfo: { title, subtitle, authors, publisher: 'Gramedia', publishedDate: '2018', imageLinks: img ? { thumbnail: 'http://x' } : undefined } });
const books = url => {
  const q = decodeURIComponent(/q=([^&]*)/.exec(url)[1]);
  if (!/key=KUNCI-TES/.test(url)) return { code: 400, body: {} };
  if (/intitle:BUMI inauthor:TERE LIYE/.test(q)) return { code: 200, body: { items: [vol('ilY', 'ILY - Serial Bumi #15', ['Tere Liye']), vol('Eud3', 'BUMI (unedited version)', ['Tere Liye']), vol('x9', 'Bumi Manusia', ['Pramoedya Ananta Toer'])] } };
  if (/intitle:LAUT BERCERITA/.test(q)) return { code: 200, body: { items: [vol('e-ZD', 'Laut Bercerita', ['Leila S. Chudori'])] } };
  if (/intitle:ATOMIC HABITS/.test(q)) return { code: 200, body: { totalItems: 0 } };
  if (/^ATOMIC HABITS/.test(q)) return { code: 200, body: { items: [vol('zz', 'Atomic Habits (Edisi Bahasa Indonesia)', ['James Clear'])] } };
  if (/intitle:MEDITATIONS/.test(q)) return { code: 200, body: { items: [vol('m1', 'Meditations', ['Marcus Aurelius'], false)] } };
  return { code: 200, body: { totalItems: 0 } };
};
// Tab Koleksi versi lama (tanpa kolom baru), seperti di Sheet pengguna sekarang
const env = makeEnv(rows, { books });
const C = env.ctx;
env.ctx.siapkanData(); env.nextPrompt = 'rak-buku-rahasia-2026'; env.ctx.aturKunci();
const kol = env.sheets[1]._data;
// buang 4 kolom baru dari tab untuk meniru tab lama
kol.forEach(r => r.splice(11));
ok(kol[0].length === 11 && !kol[0].includes('Cover'), 'meniru tab Koleksi lama (11 kolom)');
let g = env.get(); ok(g.ok && g.buku.length === 73, 'GET tetap jalan dengan tab lama');
ok(kol[0].slice(11).join() === 'Cover,Google Books,Sinopsis,Cek Cover', 'kolom Cover, Google Books, Sinopsis, Cek Cover ditambahkan otomatis di ujung');
ok(Object.keys(g.buku[0]).join() === 'id,no,judul,penulis,kategori,status,cover,gb,sinopsis', 'katalog publik kini membawa cover, gb, sinopsis');
ok(!JSON.stringify(g).match(/Wulan|Gilang|Nadia|catatan uji|Cek Cover/), 'peminjam, catatan dan status cek tetap tidak bocor');
// penulisUtama_
ok(C.penulisUtama_('DR. RUSMAN, M.PD') === 'RUSMAN', 'penulis: gelar dibuang');
ok(C.penulisUtama_('ABIGAIL LIMURIA & CANIA CITTA') === 'ABIGAIL LIMURIA', 'penulis: ambil penulis pertama');
ok(C.penulisUtama_('A\nB') === 'A', 'penulis: baris pertama');
// tanpa kunci books
env.alerts.length = 0; C.isiCoverOtomatis(); ok(env.alerts[0].includes('belum ada'), 'tanpa BOOKS_KEY: pesan jelas, tidak ada yang berubah');
env.props.BOOKS_KEY = 'KUNCI-TES';
const K = 'rak-buku-rahasia-2026';
let p = env.post({ aksi: 'cariCover', kunci: K, judul: 'BUMI', penulis: 'TERE LIYE' });
ok(p.ok && p.hasil[0].id === 'Eud3', 'cari cover Bumi: edisi "BUMI" diutamakan di atas ILY dan Bumi Manusia');
ok(p.hasil[0].cover.startsWith('https://books.google.com/books/content?id=Eud3') && p.hasil[0].cover.includes('fife=w400'), 'url cover https resolusi 400');
ok(env.post({ aksi: 'cariCover', kunci: 'salah-salah-salah', judul: 'BUMI' }).galat === 'kunci_salah', 'cari cover butuh kunci pemilik');
// isi otomatis
env.alerts.length = 0; C.isiCoverOtomatis();
console.log('   ', env.alerts[0].replace(/\n/g, ' / '));
const v = env.post({ aksi: 'semua', kunci: K }).buku; const by = Object.fromEntries(v.map(b => [b.id, b]));
ok(by.b001.cover.includes('Eud3') && by.b001.cekCover === 'OK', 'Bumi: cover terpasang, status OK');
ok(by.b031.cover.includes('e-ZD') && by.b031.cekCover === 'OK', 'Laut Bercerita: cover terpasang, status OK');
const ah = v.find(b => /ATOMIC/.test(b.judul)); ok(ah.cover.includes('zz') && ah.cekCover === 'OK', 'Atomic Habits: ketemu lewat pencarian kedua');
const md = v.find(b => b.judul === 'MEDITATIONS'); ok(!md.cover && md.cekCover === 'Tidak ketemu', 'Meditations tanpa gambar: Tidak ketemu');
ok(v.filter(b => b.cekCover === 'Tidak ketemu').length === 70, 'sisanya ditandai Tidak ketemu (tiruan hanya kenal 4 judul)');
// jalan ulang: yang sudah ada cover dilewati
const nFetch = env.fetched.length; env.alerts.length = 0; C.isiCoverOtomatis(); ok(/Dilewati \(sudah ada cover\): 3/.test(env.alerts[0]), 'jalan ulang melewati buku yang sudah ber-cover');
// simpan dari aplikasi: sinopsis + cover manual, pertahankan data lain
p = env.post({ aksi: 'simpan', kunci: K, buku: { ...by.b012, sinopsis: 'Baris satu.\nBaris dua.', cover: 'https://contoh.org/c.jpg', cekCover: 'Manual' } });
ok(p.ok && p.buku.sinopsis === 'Baris satu.\nBaris dua.' && p.buku.cekCover === 'Manual' && p.buku.cover === 'https://contoh.org/c.jpg', 'sinopsis dan cover manual tersimpan');
p = env.post({ aksi: 'simpan', kunci: K, buku: { ...by.b013, cover: 'javascript:alert(1)' } });
ok(p.buku.cover === '', 'link cover tidak aman ditolak');
p = env.post({ aksi: 'simpan', kunci: K, buku: { ...by.b001, status: 'Sedang' } });
ok(p.buku.cover.includes('Eud3') && p.buku.cekCover === 'OK', 'mengubah status tidak menghapus cover');
g = env.get(); ok(g.buku.find(b => b.id === 'b012').sinopsis.startsWith('Baris satu'), 'sinopsis tampil di katalog publik');
// kunci books salah
env.props.BOOKS_KEY = 'SALAH'; ok(env.post({ aksi: 'cariCover', kunci: K, judul: 'BUMI' }).galat === 'kunci_books_salah', 'kunci Google Books salah: galat jelas');
// judul lebih pendek (buku lain) tidak boleh dianggap cocok
{
  const k = C.nilaiKandidat_({ id: 'p1', volumeInfo: { title: 'Pulang', authors: ['Tere Liye'], imageLinks: { thumbnail: 'x' } } }, 'PULANG - PERGI', 'TERE LIYE');
  ok(C.nilaiHasil_([k]).status !== 'OK', '"Pulang" tidak dianggap cocok untuk "Pulang - Pergi"');
  const k2 = C.nilaiKandidat_({ id: 'p2', volumeInfo: { title: 'Pulang Pergi', authors: ['Tere Liye'], imageLinks: { thumbnail: 'x' } } }, 'PULANG - PERGI', 'TERE LIYE');
  ok(C.nilaiHasil_([k2]).status === 'OK', '"Pulang Pergi" cocok untuk "Pulang - Pergi"');
  const k3 = C.nilaiKandidat_({ id: 'p3', volumeInfo: { title: 'Atomic Habits', subtitle: 'Perubahan Kecil', authors: ['James Clear'], imageLinks: { thumbnail: 'x' } } }, 'ATOMIC HABITS', 'JAMES CLEAR');
  ok(C.nilaiHasil_([k3]).status === 'OK', 'judul + anak judul tetap cocok');
}
console.log('SEMUA LULUS');
// aplikasi versi lama (tanpa field cover/sinopsis) tidak boleh menghapus cover
{
  const env3 = makeEnv(rows, { books }); env3.ctx.siapkanData(); env3.nextPrompt = 'rak-buku-rahasia-2026'; env3.ctx.aturKunci(); env3.props.BOOKS_KEY = 'KUNCI-TES';
  env3.ctx.isiCoverOtomatis();
  const b1 = env3.post({ aksi: 'semua', kunci: K }).buku.find(b => b.id === 'b001');
  const lama = { id: b1.id, judul: b1.judul, penulis: b1.penulis, kategori: b1.kategori, status: 'Belum', dipinjam: '', tglPinjam: '', catatan: '' };
  const r = env3.post({ aksi: 'simpan', kunci: K, buku: lama });
  assert(r.buku.cover.includes('Eud3') && r.buku.status === 'Belum'); console.log('ok - simpan dari aplikasi lama tidak menghapus cover');
}
