const { makeEnv } = require('./mock_gas');
const assert = require('assert');
const raw = require('./data/sheet1_contoh.json');
const rows = raw.map(r => { const x = r.slice(); while (x.length < 8) x.push(''); return x; });
const env = makeEnv(rows);
const ok = (c, m) => { assert(c, m); console.log('ok -', m); };

// sebelum disiapkan
let g = env.get(); ok(!g.ok && g.galat === 'belum_disiapkan', 'GET sebelum disiapkan memberi galat jelas');
let p = env.post({ aksi: 'masuk', kunci: 'x' }); ok(p.galat === 'kunci_belum_diatur', 'POST sebelum ada kunci ditolak');

const before = JSON.stringify(env.sheets[0]._data);
env.ctx.siapkanData();
ok(JSON.stringify(env.sheets[0]._data) === before, 'Sheet1 tidak berubah');
console.log('   alert:', env.alerts.at(-1).slice(0, 80));
g = env.get(); ok(g.ok && g.buku.length === 73, 'katalog publik berisi 73 buku');
ok(g.buku.every(b => Object.keys(b).join() === 'id,no,judul,penulis,kategori,status,cover,gb,sinopsis'), 'katalog hanya kolom publik');
ok(!JSON.stringify(g).match(/Wulan|Gilang|Nadia|catatan uji/), 'nama peminjam dan catatan tidak bocor ke pengunjung');
const asal = Object.fromEntries(rows.filter(r => /^\d+$/.test(String(r[0]).trim()) && String(r[1]).trim()).map(r => ['b' + String(r[0]).trim().padStart(3, '0'), r]));
let beda = 0; for (const b of g.buku) { const r = asal[b.id]; if (!r || r[1].trim() !== b.judul || r[2].trim() !== b.penulis || r[3].trim() !== b.kategori) { beda++; console.log('beda', b.id); } }
ok(beda === 0, 'isi tab Koleksi sama dengan Sheet1');
env.ctx.siapkanData(); ok(env.alerts.at(-1).includes('sudah ada'), 'menjalankan Siapkan data dua kali tidak menimpa');

env.nextPrompt = 'pendek'; env.ctx.aturKunci(); ok(!env.props.KUNCI_HASH, 'kunci pendek ditolak');
env.nextPrompt = 'rak-buku-rahasia-2026'; env.ctx.aturKunci(); ok(env.props.KUNCI_HASH && !JSON.stringify(env.props).includes('rak-buku'), 'kunci disimpan sebagai hash, bukan teks asli');
const K = 'rak-buku-rahasia-2026';
p = env.post({ aksi: 'masuk', kunci: 'salah-salah-salah' }); ok(p.galat === 'kunci_salah', 'kunci salah ditolak');
p = env.post({ aksi: 'masuk', kunci: K }); ok(p.ok, 'kunci benar diterima');
p = env.post({ aksi: 'semua', kunci: K }); ok(p.ok && p.buku.length === 73 && p.buku.find(b => b.id === 'b070').dipinjam === 'Wulan', 'pemilik menerima data lengkap termasuk peminjam');

// tambah buku baru
p = env.post({ aksi: 'simpan', kunci: K, buku: { judul: 'Laut Bercerita', penulis: 'Leila S. Chudori', kategori: 'Novel', status: 'Sedang', dipinjam: 'Rani', tglPinjam: '2026-12-20', catatan: '=HYPERLINK("x")' } });
ok(p.ok && p.buku.no === 74 && p.buku.id, 'buku baru tersimpan dengan nomor 74');
const idBaru = p.buku.id;
const kol = env.sheets[1]._data;
ok(!JSON.stringify(kol).includes('#FORMULA'), 'teks berawalan = tidak menjadi rumus');
p = env.post({ aksi: 'semua', kunci: K }); const nb = p.buku.find(b => b.id === idBaru);
ok(nb.tglPinjam === '2026-12-20' && nb.catatan === '=HYPERLINK("x")', 'tanggal pinjam dan catatan terbaca kembali utuh');
g = env.get(); ok(g.buku.length === 74 && !JSON.stringify(g).includes('Rani'), 'katalog diperbarui (cache dibuang) dan peminjam baru tetap tersembunyi');

// ubah buku lama: status saja
const b1 = p.buku.find(b => b.id === 'b001');
p = env.post({ aksi: 'simpan', kunci: K, buku: { ...b1, status: 'Sedang' } }); ok(p.ok && p.buku.no === 1 && p.buku.status === 'Sedang' && p.buku.dibuat === b1.dibuat, 'ubah status mempertahankan nomor dan tanggal dibuat');
// sudah kembali
p = env.post({ aksi: 'ubah', kunci: K, id: 'b070', data: { dipinjam: '', tglPinjam: '' } }); ok(p.ok && p.buku.dipinjam === '' && p.buku.catatan === 'catatan uji', 'Sudah kembali mengosongkan peminjam, catatan tetap');
p = env.post({ aksi: 'ubah', kunci: K, id: 'b070', data: { dipinjam: 'Wulan', tglPinjam: '' } }); ok(p.buku.dipinjam === 'Wulan', 'urungkan Sudah kembali berhasil');
// hapus lalu urungkan
const n0 = env.post({ aksi: 'semua', kunci: K }).buku.length;
p = env.post({ aksi: 'hapus', kunci: K, id: 'b072' }); const copy = p.buku;
ok(p.ok && env.post({ aksi: 'semua', kunci: K }).buku.length === n0 - 1, 'hapus buku berhasil');
p = env.post({ aksi: 'simpan', kunci: K, buku: copy }); ok(p.ok && p.buku.id === 'b072' && p.buku.no === 72 && p.buku.dibuat === copy.dibuat && p.buku.dipinjam === 'Nadia', 'urungkan hapus memulihkan id, nomor, peminjam');
// tanpa kunci / data aneh
ok(env.post({ aksi: 'simpan', buku: { judul: 'x' } }).galat === 'kunci_salah', 'menyimpan tanpa kunci ditolak');
ok(env.post({ aksi: 'simpan', kunci: K, buku: { judul: '  ' } }).galat === 'judul_kosong', 'judul kosong ditolak');
ok(env.post({ aksi: 'simpan', kunci: K, buku: { id: '<x>', judul: 'a' } }).galat === 'id_tidak_sah', 'id aneh ditolak');
ok(env.post('bukan json').galat === 'format', 'kiriman rusak ditolak');
// pembatas tebakan kunci
for (let i = 0; i < 25; i++) env.post({ aksi: 'masuk', kunci: 'tebak-tebak-' + i });
ok(env.post({ aksi: 'masuk', kunci: K }).galat === 'terkunci_sementara', 'setelah 20 tebakan salah, penyimpanan dikunci sementara');
env.cache.gagal = '0';
// web app tanpa spreadsheet aktif tetap jalan lewat SHEET_ID
const env2 = makeEnv(rows); env2.ctx.siapkanData(); const props = env2.props;
env2.SpreadsheetApp.getActiveSpreadsheet = () => null;
ok(env2.get().buku.length === 73, 'web app memakai SHEET_ID kalau spreadsheet aktif tidak ada');
console.log('SEMUA LULUS');
