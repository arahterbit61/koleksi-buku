/**
 * Koleksi Buku — penjaga data untuk aplikasi koleksi buku.
 *
 * Cara pakai singkat:
 *   1. Tempel seluruh isi file ini di Extensions › Apps Script, lalu simpan.
 *   2. Muat ulang Google Sheet. Muncul menu "Koleksi Buku".
 *   3. Jalankan "1. Siapkan data", lalu "2. Atur kunci pemilik".
 *   4. Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone).
 *   5. (Opsional) Simpan kunci Google Books API di Project Settings › Script Properties
 *      dengan nama BOOKS_KEY, lalu jalankan menu "3. Cari cover otomatis".
 *
 * Sheet1 tidak pernah diubah. Semua data aplikasi ada di tab "Koleksi".
 * Buku yang ingin dibeli ada di tab "Wishlist" (dibuat otomatis saat item pertama disimpan).
 * Pengunjung hanya menerima judul, penulis, kategori, status baca, cover dan sinopsis;
 * dari wishlist hanya judul, penulis, kategori, prioritas dan cover.
 */

var TAB = 'Koleksi';
var SUMBER = 'Sheet1';
var KOLOM = {
  id: 'id', no: 'No', judul: 'Judul Buku', penulis: 'Penulis', kategori: 'Kategori', status: 'Status Baca',
  dipinjam: 'Dipinjam', tglPinjam: 'Tanggal Pinjam', catatan: 'Catatan', dibuat: 'Dibuat', diubah: 'Diubah',
  cover: 'Cover', gb: 'Google Books', sinopsis: 'Sinopsis', cekCover: 'Cek Cover'
};
var KOLOM_BARU = ['cover', 'gb', 'sinopsis', 'cekCover'];
var PUBLIK = ['id', 'no', 'judul', 'penulis', 'kategori', 'status', 'cover', 'gb', 'sinopsis'];
var CEK = ['OK', 'Ragu', 'Tidak ketemu', 'Dipilih', 'Manual'];
var STATUS = ['Selesai', 'Sedang', 'Sebagian', 'Belum'];
var BATAS = { judul: 300, penulis: 500, kategori: 80, dipinjam: 120, catatan: 500, sinopsis: 3000, url: 500 };
var MAKS_GAGAL = 20;          // salah kunci sebanyak ini dalam 10 menit → penyimpanan dikunci sementara
var CACHE_KATALOG = 'katalog-v3';

// Wishlist: buku yang ingin dibeli, di tab terpisah supaya angka koleksi tidak tercampur.
var TAB_W = 'Wishlist';
var KOLOM_W = {
  id: 'id', judul: 'Judul Buku', penulis: 'Penulis', kategori: 'Kategori', prioritas: 'Prioritas',
  harga: 'Perkiraan Harga', link: 'Link Toko', catatan: 'Catatan', cover: 'Cover', gb: 'Google Books',
  cekCover: 'Cek Cover', dibuat: 'Dibuat', diubah: 'Diubah'
};
var PUBLIK_W = ['id', 'judul', 'penulis', 'kategori', 'prioritas', 'cover'];
var PRIORITAS = ['Tinggi', 'Sedang', 'Rendah'];

// ---------- menu di Google Sheet ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Koleksi Buku')
    .addItem('1. Siapkan data', 'siapkanData')
    .addItem('2. Atur kunci pemilik', 'aturKunci')
    .addItem('3. Cari cover otomatis (Google Books)', 'isiCoverOtomatis')
    .addToUi();
}

function siapkanData() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  if (ss.getSheetByName(TAB)) {
    ui.alert('Tab "' + TAB + '" sudah ada', 'Tidak ada yang diubah. Data aplikasi sudah memakai tab ini.', ui.ButtonSet.OK);
    return;
  }
  var src = ss.getSheetByName(SUMBER) || ss.getSheets()[0];
  var v = src.getDataRange().getDisplayValues();
  var h = -1;
  for (var r = 0; r < v.length && h < 0; r++) {
    if (v[r].some(function (x) { return String(x).trim().toLowerCase() === 'judul buku'; })) h = r;
  }
  if (h < 0) {
    ui.alert('Kolom "Judul Buku" tidak ditemukan di ' + src.getName() + '.');
    return;
  }
  var head = v[h].map(function (x) { return String(x).trim().toLowerCase(); });
  var col = function (nama) { return head.indexOf(nama.toLowerCase()); };
  var c = { no: col('no'), judul: col('Judul Buku'), penulis: col('Penulis'), kategori: col('Kategori'), status: col('Status Baca'),
    dipinjam: col('Dipinjam'), tglPinjam: col('Tanggal Pinjam'), catatan: col('Catatan') };
  var ambil = function (row, k) { return c[k] < 0 ? '' : String(row[c[k]] == null ? '' : row[c[k]]).trim(); };
  var now = new Date().toISOString(), out = [], dipakai = {}, urut = 0;
  for (var i = h + 1; i < v.length; i++) {
    var row = v[i], judul = ambil(row, 'judul');
    if (!judul) continue;
    var no = parseInt(ambil(row, 'no'), 10);
    if (!(no > 0)) no = urut + 1;
    urut = Math.max(urut, no);
    var id = 'b' + ('00' + no).slice(-3);
    while (dipakai[id]) id = id + 'x';
    dipakai[id] = true;
    var st = ambil(row, 'status');
    out.push([id, no, judul, ambil(row, 'penulis'), ambil(row, 'kategori'), STATUS.indexOf(st) >= 0 ? st : (st || 'Belum'),
      ambil(row, 'dipinjam'), ambil(row, 'tglPinjam'), ambil(row, 'catatan'), now, now, '', '', '', ''].map(aman_));
  }
  var sh = ss.insertSheet(TAB);
  var judulKolom = Object.keys(KOLOM).map(function (k) { return KOLOM[k]; });
  sh.getRange(1, 1, Math.max(out.length + 1, 2), judulKolom.length).setNumberFormat('@');
  sh.getRange(1, 1, 1, judulKolom.length).setValues([judulKolom]).setFontWeight('bold');
  sh.setFrozenRows(1);
  if (out.length) {
    sh.getRange(2, 2, out.length, 1).setNumberFormat('0');
    sh.getRange(2, 1, out.length, judulKolom.length).setValues(out);
  }
  hapusCache_();
  ui.alert('Selesai', out.length + ' buku disalin ke tab "' + TAB + '". ' + src.getName() + ' tidak diubah.\n\nLangkah berikutnya: menu Koleksi Buku › 2. Atur kunci pemilik.', ui.ButtonSet.OK);
}

function aturKunci() {
  var ui = SpreadsheetApp.getUi();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  var res = ui.prompt('Kunci pemilik',
    'Tulis kunci rahasia, minimal 10 karakter. Kunci ini kamu ketik sekali di setiap HP/laptopmu agar bisa menambah dan mengubah buku. Jangan bagikan ke orang lain.',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var k = String(res.getResponseText() || '').trim();
  if (k.length < 10) {
    ui.alert('Kunci terlalu pendek', 'Pakai minimal 10 karakter. Kunci lama (kalau ada) tidak berubah.', ui.ButtonSet.OK);
    return;
  }
  var salt = Utilities.getUuid();
  var p = PropertiesService.getScriptProperties();
  p.setProperty('KUNCI_SALT', salt);
  p.setProperty('KUNCI_HASH', hash_(salt + k));
  CacheService.getScriptCache().remove('gagal');
  ui.alert('Kunci tersimpan', 'Kunci lama tidak berlaku lagi. Masukkan kunci yang sama di aplikasi lewat "Masuk sebagai pemilik".', ui.ButtonSet.OK);
}

// ---------- pintu untuk aplikasi ----------
function doGet(e) {
  try {
    var aksi = (e && e.parameter && e.parameter.aksi) || 'katalog';
    if (aksi !== 'katalog') return jawab_({ ok: false, galat: 'aksi_tidak_dikenal' });
    var k = katalog_();
    return jawab_({ ok: true, buku: k.buku, wish: k.wish, waktu: new Date().toISOString() });
  } catch (x) {
    var m = String((x && x.message) || x);
    return jawab_({ ok: false, galat: /^[a-z_]+$/.test(m) ? m : 'server', pesan: m });
  }
}

function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return jawab_({ ok: false, galat: 'format' }); }
  try {
    var cek = cekKunci_(req.kunci);
    if (cek !== 'ok') return jawab_({ ok: false, galat: cek });
    switch (req.aksi) {
      case 'masuk': return jawab_({ ok: true });
      case 'semua': return jawab_({ ok: true, buku: baca_().buku.map(bersih_), wish: wishAman_().map(bersihW_), waktu: new Date().toISOString() });
      case 'simpan': return jawab_({ ok: true, buku: denganKunci_(function () { return simpan_(req.buku); }) });
      case 'ubah': return jawab_({ ok: true, buku: denganKunci_(function () { return ubah_(req.id, req.data); }) });
      case 'hapus': return jawab_({ ok: true, buku: denganKunci_(function () { return hapus_(req.id); }) });
      case 'simpanWish': return jawab_({ ok: true, wish: denganKunci_(function () { return simpanWish_(req.wish); }) });
      case 'hapusWish': return jawab_({ ok: true, wish: denganKunci_(function () { return hapusWish_(req.id); }) });
      case 'beli': return jawab_(Object.assign({ ok: true }, denganKunci_(function () { return beli_(req.id); })));
      case 'batalBeli': return jawab_({ ok: true, wish: denganKunci_(function () { return batalBeli_(req.bukuId, req.wish); }) });
      case 'cariCover': return jawab_({ ok: true, hasil: cariBuku_(teks_(req.judul, BATAS.judul), teks_(req.penulis, BATAS.penulis)) });
      default: return jawab_({ ok: false, galat: 'aksi_tidak_dikenal' });
    }
  } catch (x) {
    var m = String((x && x.message) || x);
    return jawab_({ ok: false, galat: /^[a-z_]+$/.test(m) ? m : 'server', pesan: m });
  }
}

// ---------- isi ----------
function katalog_() {
  var cache = CacheService.getScriptCache();
  var ada = cache.get(CACHE_KATALOG);
  if (ada) return JSON.parse(ada);
  var pilih = function (daftar) {
    return function (b) { var o = {}; daftar.forEach(function (k) { o[k] = b[k]; }); return o; };
  };
  var L = { buku: baca_().buku.map(pilih(PUBLIK)), wish: wishAman_().map(pilih(PUBLIK_W)) };
  try { cache.put(CACHE_KATALOG, JSON.stringify(L), 300); } catch (x) { /* terlalu besar untuk cache: lewati */ }
  return L;
}

function simpan_(b) {
  if (!b || typeof b !== 'object') throw new Error('data_kosong');
  var d = baca_();
  var id = String(b.id || '').trim();
  if (id && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new Error('id_tidak_sah');
  var lama = null;
  for (var i = 0; i < d.buku.length; i++) if (d.buku[i].id === id) lama = d.buku[i];
  var now = new Date().toISOString();
  var judul = teks_(b.judul, BATAS.judul);
  if (!judul) throw new Error('judul_kosong');
  var maxNo = d.buku.reduce(function (m, x) { return Math.max(m, Number(x.no) || 0); }, 0);
  var noKirim = Number(b.no);
  var baru = {
    id: id || ('b' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)),
    no: lama ? lama.no : (noKirim > 0 && noKirim < 1e6 ? Math.floor(noKirim) : maxNo + 1),
    judul: judul,
    penulis: teks_(b.penulis, BATAS.penulis),
    kategori: teks_(b.kategori, BATAS.kategori),
    status: STATUS.indexOf(b.status) >= 0 ? b.status : 'Belum',
    dipinjam: teks_(b.dipinjam, BATAS.dipinjam),
    tglPinjam: tanggal_(b.tglPinjam),
    catatan: teks_(b.catatan, BATAS.catatan),
    dibuat: lama ? lama.dibuat : (iso_(b.dibuat) || now),
    diubah: now,
    cover: 'cover' in b ? url_(b.cover) : (lama ? lama.cover : ''),
    gb: 'gb' in b ? url_(b.gb) : (lama ? lama.gb : ''),
    sinopsis: 'sinopsis' in b ? teks_(b.sinopsis, BATAS.sinopsis) : (lama ? lama.sinopsis : ''),
    cekCover: CEK.indexOf(b.cekCover) >= 0 ? b.cekCover : (lama ? lama.cekCover : '')
  };
  if (!baru.cover) baru.cekCover = baru.cekCover === 'Tidak ketemu' ? 'Tidak ketemu' : '';
  if (!baru.dipinjam) baru.tglPinjam = '';
  tulis_(d, lama, baru);
  return bersih_(baru);
}

function ubah_(id, data) {
  var d = baca_(), lama = null;
  for (var i = 0; i < d.buku.length; i++) if (d.buku[i].id === String(id)) lama = d.buku[i];
  if (!lama) throw new Error('buku_tidak_ada');
  data = data || {};
  var baru = {};
  Object.keys(lama).forEach(function (k) { baru[k] = lama[k]; });
  if ('dipinjam' in data) baru.dipinjam = teks_(data.dipinjam, BATAS.dipinjam);
  if ('tglPinjam' in data) baru.tglPinjam = tanggal_(data.tglPinjam);
  if ('catatan' in data) baru.catatan = teks_(data.catatan, BATAS.catatan);
  if ('status' in data && STATUS.indexOf(data.status) >= 0) baru.status = data.status;
  if (!baru.dipinjam) baru.tglPinjam = '';
  baru.diubah = new Date().toISOString();
  tulis_(d, lama, baru);
  return bersih_(baru);
}

function hapus_(id) {
  var d = baca_(), lama = null;
  for (var i = 0; i < d.buku.length; i++) if (d.buku[i].id === String(id)) lama = d.buku[i];
  if (!lama) throw new Error('buku_tidak_ada');
  d.sh.deleteRow(lama._baris);
  hapusCache_();
  return bersih_(lama);
}

// ---------- wishlist ----------
// Masalah di tab Wishlist tidak boleh membuat koleksi gagal dimuat.
function wishAman_() {
  try { return bacaWish_(false).wish; } catch (x) { return []; }
}

function bacaWish_(buat) {
  var ss = spreadsheet_(), sh = ss.getSheetByName(TAB_W);
  var judulKolom = Object.keys(KOLOM_W).map(function (k) { return KOLOM_W[k]; });
  if (!sh) {
    if (!buat) return { sh: null, head: [], idx: {}, wish: [] };
    sh = ss.insertSheet(TAB_W);
    sh.getRange(1, 1, 2, judulKolom.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, judulKolom.length).setValues([judulKolom]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  var v = sh.getDataRange().getValues();
  var head = (v[0] || []).map(function (x) { return String(x).trim(); });
  var idx = {};
  Object.keys(KOLOM_W).forEach(function (k) { idx[k] = head.indexOf(KOLOM_W[k]); });
  if (idx.id < 0 || idx.judul < 0) throw new Error('kolom_wishlist_hilang');
  var kurang = Object.keys(KOLOM_W).filter(function (k) { return idx[k] < 0; });
  if (kurang.length && buat) {
    var mulai = head.length + 1;
    sh.getRange(1, mulai, Math.max(sh.getLastRow(), 2), kurang.length).setNumberFormat('@');
    sh.getRange(1, mulai, 1, kurang.length).setValues([kurang.map(function (k) { return KOLOM_W[k]; })]).setFontWeight('bold');
    kurang.forEach(function (k, i) { idx[k] = head.length + i; head.push(KOLOM_W[k]); });
  }
  var tz = Session.getScriptTimeZone(), wish = [];
  for (var r = 1; r < v.length; r++) {
    var row = v[r], id = String(row[idx.id] == null ? '' : row[idx.id]).trim();
    if (!id) continue;
    var w = { _baris: r + 1, _row: row };
    Object.keys(KOLOM_W).forEach(function (k) { w[k] = idx[k] < 0 ? '' : nilai_(row[idx[k]], k, tz); });
    wish.push(w);
  }
  return { sh: sh, head: head, idx: idx, wish: wish };
}

function tulisW_(d, lama, baru) {
  var lebar = d.head.length;
  var row = lama ? lama._row.slice() : new Array(lebar).fill('');
  while (row.length < lebar) row.push('');
  Object.keys(KOLOM_W).forEach(function (k) {
    if (d.idx[k] >= 0) row[d.idx[k]] = aman_(baru[k] == null ? '' : String(baru[k]));
  });
  var baris = lama ? lama._baris : d.sh.getLastRow() + 1;
  var rng = d.sh.getRange(baris, 1, 1, lebar);
  if (!lama) rng.setNumberFormat('@');
  rng.setValues([row]);
  hapusCache_();
}

function bersihW_(w) {
  var o = {};
  Object.keys(KOLOM_W).forEach(function (k) { o[k] = w[k] == null ? '' : w[k]; });
  return o;
}

function simpanWish_(w) {
  if (!w || typeof w !== 'object') throw new Error('data_kosong');
  var d = bacaWish_(true);
  var id = String(w.id || '').trim();
  if (id && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new Error('id_tidak_sah');
  var lama = null;
  for (var i = 0; i < d.wish.length; i++) if (d.wish[i].id === id) lama = d.wish[i];
  var judul = teks_(w.judul, BATAS.judul);
  if (!judul) throw new Error('judul_kosong');
  var now = new Date().toISOString();
  var baru = {
    id: id || ('w' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)),
    judul: judul,
    penulis: teks_(w.penulis, BATAS.penulis),
    kategori: teks_(w.kategori, BATAS.kategori),
    prioritas: PRIORITAS.indexOf(w.prioritas) >= 0 ? w.prioritas : 'Sedang',
    harga: harga_(w.harga),
    link: url_(w.link),
    catatan: teks_(w.catatan, BATAS.catatan),
    cover: url_(w.cover),
    gb: url_(w.gb),
    cekCover: CEK.indexOf(w.cekCover) >= 0 ? w.cekCover : '',
    dibuat: lama ? lama.dibuat : (iso_(w.dibuat) || now),
    diubah: now
  };
  if (!baru.cover) baru.cekCover = '';
  tulisW_(d, lama, baru);
  return bersihW_(baru);
}

function hapusWish_(id) {
  var d = bacaWish_(false), lama = null;
  for (var i = 0; i < d.wish.length; i++) if (d.wish[i].id === String(id)) lama = d.wish[i];
  if (!lama) throw new Error('wish_tidak_ada');
  d.sh.deleteRow(lama._baris);
  hapusCache_();
  return bersihW_(lama);
}

// "Sudah dibeli": salin ke Koleksi sebagai buku baru (Belum dibaca), lalu hapus dari wishlist.
function beli_(id) {
  var d = bacaWish_(false), lama = null;
  for (var i = 0; i < d.wish.length; i++) if (d.wish[i].id === String(id)) lama = d.wish[i];
  if (!lama) throw new Error('wish_tidak_ada');
  var buku = simpan_({ judul: lama.judul, penulis: lama.penulis, kategori: lama.kategori, status: 'Belum',
    cover: lama.cover, gb: lama.gb, cekCover: lama.cekCover, sinopsis: '', catatan: '' });
  d.sh.deleteRow(lama._baris);
  hapusCache_();
  return { buku: buku, wish: bersihW_(lama) };
}

// Urungkan "Sudah dibeli": buku dikeluarkan lagi dari Koleksi, item kembali ke wishlist.
function batalBeli_(bukuId, w) {
  try { hapus_(bukuId); } catch (x) { if (String(x.message) !== 'buku_tidak_ada') throw x; }
  return simpanWish_(w);
}

// ---------- membaca dan menulis tab Koleksi ----------
function spreadsheet_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (x) { ss = null; }
  if (!ss) {
    var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!id) throw new Error('belum_disiapkan');
    ss = SpreadsheetApp.openById(id);
  }
  return ss;
}

function baca_() {
  var sh = spreadsheet_().getSheetByName(TAB);
  if (!sh) throw new Error('belum_disiapkan');
  var v = sh.getDataRange().getValues();
  var head = (v[0] || []).map(function (x) { return String(x).trim(); });
  var kurang = KOLOM_BARU.filter(function (k) { return head.indexOf(KOLOM[k]) < 0; });
  if (kurang.length) {
    var mulai = head.length + 1;
    sh.getRange(1, mulai, Math.max(sh.getLastRow(), 2), kurang.length).setNumberFormat('@');
    sh.getRange(1, mulai, 1, kurang.length).setValues([kurang.map(function (k) { return KOLOM[k]; })]).setFontWeight('bold');
    v = sh.getDataRange().getValues();
    head = (v[0] || []).map(function (x) { return String(x).trim(); });
  }
  var idx = {};
  Object.keys(KOLOM).forEach(function (k) { idx[k] = head.indexOf(KOLOM[k]); });
  if (idx.id < 0 || idx.judul < 0) throw new Error('kolom_hilang');
  var tz = Session.getScriptTimeZone();
  var buku = [];
  for (var r = 1; r < v.length; r++) {
    var row = v[r], id = String(row[idx.id] == null ? '' : row[idx.id]).trim();
    if (!id) continue;
    var b = { _baris: r + 1, _row: row };
    Object.keys(KOLOM).forEach(function (k) { b[k] = idx[k] < 0 ? '' : nilai_(row[idx[k]], k, tz); });
    buku.push(b);
  }
  buku.sort(function (a, b) { return (Number(a.no) || 0) - (Number(b.no) || 0); });
  return { sh: sh, head: head, idx: idx, buku: buku };
}

function tulis_(d, lama, baru) {
  var lebar = d.head.length;
  var row = lama ? lama._row.slice() : new Array(lebar).fill('');
  Object.keys(KOLOM).forEach(function (k) {
    if (d.idx[k] >= 0) row[d.idx[k]] = k === 'no' ? (Number(baru.no) || '') : aman_(baru[k] == null ? '' : String(baru[k]));
  });
  var baris = lama ? lama._baris : d.sh.getLastRow() + 1;
  var rng = d.sh.getRange(baris, 1, 1, lebar);
  if (!lama) rng.setNumberFormat('@');
  if (!lama && d.idx.no >= 0) d.sh.getRange(baris, d.idx.no + 1).setNumberFormat('0');
  rng.setValues([row]);
  hapusCache_();
}

function nilai_(x, k, tz) {
  if (x instanceof Date) {
    if (k === 'tglPinjam') return Utilities.formatDate(x, tz, 'yyyy-MM-dd');
    return x.toISOString();
  }
  if (k === 'no') { var n = Number(x); return x === '' || isNaN(n) ? '' : n; }
  var s = String(x == null ? '' : x).trim();
  return s.charAt(0) === "'" ? s.slice(1) : s;
}

function bersih_(b) {
  var o = {};
  Object.keys(KOLOM).forEach(function (k) { o[k] = b[k] == null ? '' : b[k]; });
  return o;
}

// ---------- cover dari Google Books ----------
function kunciBooks_() {
  var k = PropertiesService.getScriptProperties().getProperty('BOOKS_KEY');
  if (!k) throw new Error('kunci_books_belum_ada');
  return String(k).trim();
}

function rapiCari_(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' dan ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function penulisUtama_(p) {
  var s = String(p || '').split('\n')[0].split('|')[0];
  s = s.split(',')[0];                                            // buang gelar di belakang koma
  s = s.replace(/\b(prof|dr|drs|ir|hj|h)\.\s*/gi, ' ');           // buang gelar di depan
  s = s.split(/\s*&\s*|\s+dan\s+/i)[0];
  return s.replace(/\s+/g, ' ').trim();
}

function urlCari_(q, key) {
  return 'https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent(q) + '&maxResults=10&printType=books&country=ID&key=' + encodeURIComponent(key);
}

function sampulUrl_(id) { return 'https://books.google.com/books/content?id=' + encodeURIComponent(id) + '&printsec=frontcover&img=1&zoom=1&fife=w400'; }

function nilaiKandidat_(it, judul, penulis) {
  var vi = it.volumeInfo || {};
  var tanpaKurung = function (t) { return String(t || '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' '); };
  var j1 = rapiCari_(tanpaKurung(judul)), j2 = rapiCari_(tanpaKurung(vi.title)), j3 = rapiCari_(tanpaKurung(vi.title) + ' ' + (vi.subtitle || ''));
  var sJ = 0;
  if (j1 && (j1 === j2 || j1 === j3)) sJ = 3;
  else if (j1 && j2 && j2.indexOf(j1 + ' ') === 0) sJ = 2.5;          // judul mereka = judul kita + anak judul
  else if (j1 && j2 && j2.indexOf(' ' + j1 + ' ') >= 0) sJ = 2;         // judul kita utuh di dalam judul mereka
  else if (j1 && j2 && j2.indexOf(j1) >= 0) sJ = 1;                    // mirip, misalnya beda bentuk jamak
  else if (j1 && j2 && j1.indexOf(j2) >= 0) sJ = 0.5;                   // judul mereka lebih pendek: hampir pasti buku lain
  else {
    var t1 = j1.split(' ').filter(function (w) { return w.length > 2; });
    var t2 = ' ' + j3 + ' ';
    var sama = t1.filter(function (w) { return t2.indexOf(' ' + w + ' ') >= 0; }).length;
    if (t1.length && sama / t1.length >= 0.6) sJ = 1;
  }
  var p1 = rapiCari_(penulisUtama_(penulis)).split(' ').filter(function (w) { return w.length > 2; });
  var p2 = ' ' + rapiCari_((vi.authors || []).join(' ')) + ' ';
  var sP = p1.length && p1.some(function (w) { return p2.indexOf(' ' + w + ' ') >= 0; }) ? 2 : 0;
  var ada = !!(vi.imageLinks && (vi.imageLinks.thumbnail || vi.imageLinks.smallThumbnail));
  return {
    id: it.id, judul: (vi.title || '') + (vi.subtitle ? ': ' + vi.subtitle : ''), penulis: (vi.authors || []).join(', '),
    terbit: [vi.publisher || '', String(vi.publishedDate || '').slice(0, 4)].filter(String).join(', '),
    cover: ada ? sampulUrl_(it.id) : '', gb: 'https://books.google.com/books?id=' + encodeURIComponent(it.id),
    skorJudul: sJ, skorPenulis: sP, skor: sJ + sP + (ada ? 1 : 0)
  };
}

function urutKandidat_(items, judul, penulis) {
  return (items || []).map(function (it) { return nilaiKandidat_(it, judul, penulis); })
    .sort(function (a, b) { return b.skor - a.skor; });
}

function nilaiHasil_(L) {
  var pakai = L.filter(function (x) { return x.cover; })[0];
  if (!pakai) return { status: 'Tidak ketemu' };
  if (pakai.skorJudul >= 2 && pakai.skorPenulis >= 2) return { status: 'OK', pilih: pakai };
  if (pakai.skorJudul >= 1) return { status: 'Ragu', pilih: pakai };
  return { status: 'Tidak ketemu' };
}

function ambilJson_(url) {
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var kode = r.getResponseCode();
  if (kode === 429) throw new Error('kuota_books_habis');
  if (kode === 400 || kode === 403) {
    var alasan = '';
    try { alasan = JSON.parse(r.getContentText()).error.errors[0].reason; } catch (x) { alasan = ''; }
    throw new Error(/key|Key|forbidden|accessNotConfigured/.test(alasan) || !alasan ? 'kunci_books_salah' : 'books_gagal');
  }
  if (kode !== 200) throw new Error('books_gagal');
  return JSON.parse(r.getContentText() || '{}');
}

// Untuk memeriksa sambungan ke Google Books dari editor Apps Script (Jalankan › cekGoogleBooks).
function cekGoogleBooks() {
  var r = UrlFetchApp.fetch(urlCari_('intitle:Laut Bercerita', kunciBooks_()), { muteHttpExceptions: true });
  Logger.log('Kode: ' + r.getResponseCode());
  Logger.log(r.getContentText().slice(0, 1200));
}

function cariBuku_(judul, penulis) {
  if (!judul) throw new Error('judul_kosong');
  var key = kunciBooks_(), pn = penulisUtama_(penulis);
  var bersih = function (t) { return String(t || '').replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim(); };
  var qj = bersih(judul), qp = bersih(pn);
  var j = ambilJson_(urlCari_('intitle:' + qj + (qp ? ' inauthor:' + qp : ''), key));
  var L = urutKandidat_(j.items, judul, penulis);
  if (!L.length || !L[0].cover) {
    var j2 = ambilJson_(urlCari_(qj + (qp ? ' ' + qp : ''), key));
    L = L.concat(urutKandidat_(j2.items, judul, penulis));
    var lihat = {};
    L = L.filter(function (x) { if (lihat[x.id]) return false; lihat[x.id] = true; return true; }).sort(function (a, b) { return b.skor - a.skor; });
  }
  return L.filter(function (x) { return x.cover; }).slice(0, 6);
}

function isiCoverOtomatis() {
  var ui = SpreadsheetApp.getUi();
  try { kunciBooks_(); } catch (x) {
    ui.alert('Kunci Google Books belum ada', 'Simpan kunci API di Apps Script › Project Settings › Script Properties dengan nama BOOKS_KEY.', ui.ButtonSet.OK);
    return;
  }
  var hasil = isiCover_();
  var h = hasil.hitung;
  ui.alert('Pencarian cover selesai',
    'Cocok: ' + h.OK + '\nPerlu dicek: ' + h.Ragu + '\nTidak ketemu: ' + h['Tidak ketemu'] + '\nDilewati (sudah ada cover): ' + h.lewat +
    '\n\nLihat kolom "Cek Cover" di tab Koleksi untuk rinciannya.', ui.ButtonSet.OK);
}

// Dijalankan dari editor Apps Script: sama dengan menu 3, hasilnya di log.
function isiCoverDariEditor() { Logger.log(JSON.stringify(isiCover_())); }

// Dijalankan dari editor: memeriksa ulang cover otomatis (OK/Ragu) dengan aturan terbaru.
// Cover yang ternyata milik buku lain dihapus supaya bisa dicari ulang.
function periksaUlangCover() {
  var key = kunciBooks_();
  var log = denganKunci_(function () {
    var d = baca_(), catatan = [];
    d.buku.forEach(function (b) {
      if (!(b.cekCover === 'OK' || b.cekCover === 'Ragu') || !b.gb) return;
      var id = (/[?&]id=([^&]+)/.exec(b.gb) || [])[1];
      if (!id) return;
      var it = ambilJson_('https://www.googleapis.com/books/v1/volumes/' + id + '?country=ID&key=' + encodeURIComponent(key));
      var k = nilaiKandidat_(it, b.judul, b.penulis), n = nilaiHasil_([k]);
      var baru = {};
      Object.keys(b).forEach(function (x) { baru[x] = b[x]; });
      if (n.status !== 'OK') {                       // coba cari ulang dengan aturan terbaru
        var n2 = nilaiHasil_(cariBuku_(b.judul, b.penulis));
        if (n2.status === 'OK' || (n2.status === 'Ragu' && n.status === 'Tidak ketemu')) { n = n2; k = n2.pilih; }
      }
      if (n.status === b.cekCover && (!n.pilih || n.pilih.id === id)) return;
      if (n.status === 'Tidak ketemu') { baru.cover = ''; baru.gb = ''; baru.cekCover = 'Tidak ketemu'; }
      else { baru.cekCover = n.status; baru.cover = n.pilih.cover; baru.gb = n.pilih.gb; }
      tulis_(d, b, baru);
      catatan.push(b.no + '. ' + b.judul + ' → ' + (baru.cekCover || 'dihapus, cari ulang') + ' (Google: ' + k.judul + ' / ' + k.penulis + ')');
      Utilities.sleep(120);
    });
    return catatan;
  });
  Logger.log(log.length ? log.join('\n') : 'Semua cover otomatis tetap cocok.');
}

function isiCover_() {
  return denganKunci_(function () {
    var d = baca_(), hitung = { OK: 0, Ragu: 0, 'Tidak ketemu': 0, lewat: 0 }, ragu = [], tidak = [];
    d.buku.forEach(function (b) {
      if (b.cover || b.cekCover === 'Manual' || b.cekCover === 'Dipilih') { hitung.lewat++; return; }
      var L = [];
      try { L = cariBuku_(b.judul, b.penulis); } catch (e) {
        if (/kuota|kunci/.test(String(e.message))) throw e;
      }
      var n = nilaiHasil_(L);
      var baru = {};
      Object.keys(b).forEach(function (k) { baru[k] = b[k]; });
      baru.cekCover = n.status;
      if (n.pilih) { baru.cover = n.pilih.cover; baru.gb = n.pilih.gb; }
      tulis_(d, b, baru);
      hitung[n.status]++;
      if (n.status === 'Ragu') ragu.push(b.no + '. ' + b.judul);
      if (n.status === 'Tidak ketemu') tidak.push(b.no + '. ' + b.judul);
      Utilities.sleep(150);
    });
    return { hitung: hitung, ragu: ragu, tidak: tidak };
  });
}

// ---------- bantuan ----------
function denganKunci_(f) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('sibuk');
  try { return f(); } finally { lock.releaseLock(); }
}

function cekKunci_(k) {
  var p = PropertiesService.getScriptProperties();
  var salt = p.getProperty('KUNCI_SALT'), h = p.getProperty('KUNCI_HASH');
  if (!salt || !h) return 'kunci_belum_diatur';
  var cache = CacheService.getScriptCache();
  var gagal = Number(cache.get('gagal') || 0);
  if (gagal >= MAKS_GAGAL) return 'terkunci_sementara';
  if (typeof k === 'string' && k.length >= 10 && k.length <= 500 && hash_(salt + k) === h) return 'ok';
  cache.put('gagal', String(gagal + 1), 600);
  return 'kunci_salah';
}

function hash_(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}

function url_(s) { s = String(s || '').trim(); return /^https:\/\/[^\s"'<>]+$/.test(s) ? s.slice(0, BATAS.url) : ''; }
function teks_(s, maks) { return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim().slice(0, maks); }
function harga_(s) {
  s = String(s == null ? '' : s).trim().replace(/[,.]\d{1,2}$/, '');   // buang sen: "89.000,00" → "89.000"
  return s.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
}
function tanggal_(s) { s = String(s || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function iso_(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(s) ? s : ''; }
function aman_(s) { return typeof s === 'string' && /^[=+\-@]/.test(s) ? "'" + s : s; }
function hapusCache_() { try { CacheService.getScriptCache().remove(CACHE_KATALOG); } catch (x) { /* abaikan */ } }

function jawab_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
