{
const $ = id => document.getElementById(id);
const API = String(window.KOLEKSI_API || '').trim();

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEEP = { SPSS: 'SPSS', MBA: 'MBA', 'R&D': 'R&D', YAE: 'YAE', JS: 'JS', 'JS.': 'JS.', 'J.S.': 'J.S.', 'DR.': 'Dr.', 'PROF.': 'Prof.', 'PH.D.': 'Ph.D.', 'P.HD': 'Ph.D', 'M.PD': 'M.Pd', 'S.S.': 'S.S.', 'M.PHIL.': 'M.Phil.', 'S.E.': 'S.E.', 'M.M.': 'M.M.', 'M.B.A.': 'M.B.A.', 'M.M.S.': 'M.M.S.', MCKEOWN: 'McKeown' };
const KECIL = new Set(['dan', 'di', 'ke', 'yang', 'untuk', 'bagi', 'dari', 'of', 'and', 'the']);
const cap = p => { const i = p.search(/\p{L}/u); return i < 0 ? p : p.slice(0, i) + p[i].toUpperCase() + p.slice(i + 1).toLowerCase(); };
const rapi = s => {
  s = String(s || '').trim().replace(/\s+/g, ' ');
  if (!s || s !== s.toUpperCase() || !/\p{L}/u.test(s)) return s;
  return s.split(' ').map((w, i) => { const t = w.endsWith(',') ? ',' : '', c = t ? w.slice(0, -1) : w, U = c.toUpperCase();
    if (KEEP[U]) return KEEP[U] + t; if (i && KECIL.has(c.toLowerCase())) return c.toLowerCase() + t; return c.split('-').map(cap).join('-') + t; }).join(' ');
};
const penulisOf = p => { const L = String(p || '').split('\n').map(x => x.trim()).filter(Boolean); return L.length ? rapi(L[0]) + (L.length > 1 ? ' dkk.' : '') : ''; };
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const hari = ymd => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); if (!m) return null; const a = new Date(+m[1], m[2] - 1, +m[3]), b = new Date(); b.setHours(0, 0, 0, 0); return Math.max(0, Math.round((b - a) / 864e5)); };
const tglTampil = ymd => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

const ST = [
  { v: 'Selesai', l: 'Selesai', c: '#1B7A47', i: '#FFFFFF', k: 'SL', h: 'Sudah tamat dibaca.' },
  { v: 'Sedang', l: 'Sedang dibaca', c: '#2F55D4', i: '#FFFFFF', k: 'SD', h: 'Lagi kamu baca sekarang.' },
  { v: 'Sebagian', l: 'Sebagian', c: '#9AA7F0', i: '#1C2452', k: 'SB', h: 'Sudah mulai dibaca, tapi belum selesai.' },
  { v: 'Belum', l: 'Belum dibaca', c: '#D9DCE6', i: '#1C2452', k: 'BL', h: 'Belum mulai dibaca.' }
];
const stOf = v => ST.find(s => s.v === v) || { v, l: v || 'Tanpa status', c: '#D9DCE6', i: '#1C2452', k: '?', h: '' };
const KC = { 'Novel': ['#C9306A', '#FFFFFF', 'NV'], 'Self Improvement': ['#F2994A', '#1C2452', 'SI'], 'Edukasi': ['#3FB6DA', '#1C2452', 'ED'] };
const PAL = ['#7FCB8F', '#FFD45C', '#B9A0EC', '#F0B8B0', '#9FD8E8'];
const amanUrl = u => { u = String(u || '').trim(); return /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ''; };
const pubOf = b => ({ id: String(b.id), no: b.no ?? '', judul: String(b.judul || ''), penulis: String(b.penulis || ''), kategori: String(b.kategori || ''), status: String(b.status || ''),
  cover: amanUrl(b.cover), sinopsis: String(b.sinopsis || ''), gb: amanUrl(b.gb) });
const PR = ['Tinggi', 'Sedang', 'Rendah'];
const prOf = v => (PR.includes(v) ? v : 'Sedang');
const prPill = w => { const p = prOf(w.prioritas); return `<span class="pr pr-${p.toLowerCase()}">Prioritas ${p.toLowerCase()}</span>`; };
const rupiah = h => { const n = Number(String(h ?? '').replace(/\D/g, '')); return n ? 'Rp ' + n.toLocaleString('id-ID') : ''; };
const sampul = (b, cls) => { const [kc, ink] = katOf(b.kategori || 'Tanpa kategori'), u = amanUrl(b.cover), h = (rapi(b.judul).match(/\p{L}|\d/u) || ['?'])[0].toUpperCase();
  return `<span class="cvw ${cls}" aria-hidden="true" style="background:${kc};color:${ink}"><b>${esc(h)}</b>${u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`; };

// ---------- penyimpanan lokal (aman kalau diblokir) ----------
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (x) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (x) {} },
  del: k => { try { localStorage.removeItem(k); } catch (x) {} }
};
const K_KUNCI = 'kb-kunci', K_PUB = 'kb-katalog', K_SEMUA = 'kb-semua', K_TEMA = 'kb-tema';
const bacaCache = k => { try { const d = JSON.parse(ls.get(k) || 'null'); return d && Array.isArray(d.buku) ? d : null; } catch (x) { return null; } };

const S = { books: [], wish: [], wishOk: true, mode: 'buku', loaded: false, role: 'tamu', pv: false, kunci: ls.get(K_KUNCI) || '', waktu: '', ambilTerakhir: 0, sibuk: false,
  q: '', kat: '', st: '', urut: 'no', batas: 30, edit: null, hapusSiap: false, cek: false, fc: { cover: '', gb: '', cekCover: '' } };
const own = () => S.role === 'pemilik' && !S.pv;
const B = () => (S.pv ? S.books.map(pubOf) : S.books);
const BW = () => (own() ? S.wish : []);   // wishlist hanya untuk pemilik

// ---------- tema ----------
const MODES = ['light', 'dark', 'auto'];
const gelap = () => { const m = document.documentElement.getAttribute('data-mode'); return m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); };
function setMode(m, simpan) {
  if (!MODES.includes(m)) m = 'light';
  document.documentElement.setAttribute('data-mode', m);
  document.querySelectorAll('input[name=tema],input[name=tema2]').forEach(r => { r.checked = r.value === m; });
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', gelap() ? '#1A2245' : '#FFFDF8');
  if (simpan) ls.set(K_TEMA, m);
}
setMode(document.documentElement.getAttribute('data-mode'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setMode(document.documentElement.getAttribute('data-mode')));
document.addEventListener('change', e => { const r = e.target; if (r.name === 'tema' || r.name === 'tema2') setMode(r.value, true); });
const pop = $('tema-pop'), popBtn = $('tema-btn');
const tutupPop = fokus => { if (pop.hidden) return; pop.hidden = true; popBtn.setAttribute('aria-expanded', 'false'); if (fokus) popBtn.focus(); };
popBtn.addEventListener('click', () => {
  const buka = pop.hidden; pop.hidden = !buka; popBtn.setAttribute('aria-expanded', String(buka));
  if (buka) { const r = pop.querySelector('input:checked') || pop.querySelector('input'); if (r) r.focus(); }
});
document.addEventListener('click', e => { if (!pop.hidden && !e.target.closest('.temaw')) tutupPop(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); tutupPop(true); } });

// ---------- peran ----------
function applyRole() {
  const o = own();
  document.body.dataset.role = o ? 'pemilik' : 'tamu';
  if (S.pv) document.body.dataset.pv = '1'; else delete document.body.dataset.pv;
  const opt = $('urut').querySelector('option[value=baru]');
  opt.disabled = opt.hidden = !o;
  if (!o && S.urut === 'baru') S.urut = 'no';
  if (!o && (document.body.dataset.view === 'dipinjam' || document.body.dataset.view === 'wishlist')) setView('beranda');
  render();
}

const kats = () => { const m = new Map(); B().forEach(b => { const k = b.kategori || 'Tanpa kategori'; m.set(k, (m.get(k) || 0) + 1); });
  Object.keys(KC).forEach(k => { if (!m.has(k) && !B().length) m.set(k, 0); });
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id')).map(([k]) => k); };
const katOf = k => { if (KC[k]) return KC[k]; const ks = kats().filter(x => !KC[x]); const j = Math.max(0, ks.indexOf(k)); return [PAL[j % PAL.length], '#1C2452', k.split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?']; };

function info(t, ulang) {
  $('info').textContent = t || '';
  if (t && ulang) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.textContent = 'Coba lagi'; b.addEventListener('click', () => ambil(true)); $('info').appendChild(b); }
}

const perluCek = b => !b.cover || b.cekCover === 'Ragu' || b.cekCover === 'Tidak ketemu';
function cocok(b) {
  const q = norm(S.q);
  return (!S.cek || perluCek(b)) && (!S.kat || (b.kategori || 'Tanpa kategori') === S.kat) && (!S.st || b.status === S.st) &&
    (!q || norm(b.judul + ' ' + b.penulis + ' ' + rapi(b.judul) + ' ' + penulisOf(b.penulis) + ' ' + (b.dipinjam || '')).includes(q));
}
function urut(L) {
  const f = { no: (a, b) => (+a.no || 0) - (+b.no || 0), judul: (a, b) => rapi(a.judul).localeCompare(rapi(b.judul), 'id'),
    penulis: (a, b) => penulisOf(a.penulis).localeCompare(penulisOf(b.penulis), 'id') || (+a.no || 0) - (+b.no || 0),
    baru: (a, b) => String(b.diubah || '').localeCompare(String(a.diubah || '')) }[S.urut] || ((a, b) => (+a.no || 0) - (+b.no || 0));
  return [...L].sort(f);
}

function render() {
  const L = B(), n = f => L.filter(f).length, ld = S.loaded;
  $('tgl').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('n-total').textContent = ld ? L.length : '–';
  $('n-selesai').textContent = ld ? n(b => b.status === 'Selesai') : '–';
  $('n-belum').textContent = ld ? n(b => b.status === 'Belum') : '–';
  $('n-pinjam').textContent = ld ? n(b => b.dipinjam) : '–';
  const K = kats(); $('n-kat').textContent = K.length;
  $('kat').innerHTML = K.map(k => { const [c, ink, kd] = katOf(k), t = n(b => (b.kategori || 'Tanpa kategori') === k), s = n(b => (b.kategori || 'Tanpa kategori') === k && b.status === 'Selesai');
    return `<div class="card kat"><div class="row"><span class="kc" aria-hidden="true" style="background:${c};color:${ink}">${esc(kd)}</span><div><h3 style="font-size:20px;line-height:1.2;font-weight:700">${esc(k)}</h3><p class="lbl" style="margin-top:2px">Kategori</p></div></div>
    <p class="big"><b>${t}</b><span class="lbl">buku</span></p>
    <div><div class="bar" aria-hidden="true"><i style="width:${t ? s / t * 100 : 0}%;background:#1B7A47"></i></div><p class="note" style="margin-top:6px">${s} dari ${t} sudah selesai dibaca</p></div>
    <div class="acts"><button type="button" class="btn sm" data-act="lihat-kat" data-k="${esc(k)}">Lihat buku</button>${own() ? `<button type="button" class="btn2 sm" data-act="tambah-kat" data-k="${esc(k)}">+ Tambah</button>` : ''}</div></div>`; }).join('');
  $('st').innerHTML = ST.map(s => { const j = n(b => b.status === s.v), p = L.length ? Math.round(j / L.length * 100) : 0;
    return `<button type="button" class="cs st" data-act="lihat-st" data-s="${esc(s.v)}" aria-label="Lihat buku berstatus ${esc(s.l)}"><span class="row"><span class="kc" aria-hidden="true" style="background:${s.c};color:${s.i}">${s.k}</span><span style="flex:1"><span style="display:block;font-size:15px;font-weight:600;color:var(--sub)">${esc(s.l)}</span><span class="n" style="display:block">${ld ? j : '–'} <span class="lbl">buku</span></span></span><svg class="chev" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></span>
    <span style="display:block"><span class="bar" aria-hidden="true" style="display:block;height:8px"><i style="width:${p}%;background:${s.c}"></i></span><span class="note" style="display:block;margin-top:6px">${p}% dari koleksi</span></span></button>`; }).join('');
  renderList(); renderPinjam(); renderPenulis(); renderWish();
  const P = [...new Set([...L, ...BW()].map(b => penulisOf(b.penulis)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
  $('dl-penulis').innerHTML = P.map(p => `<option value="${esc(p)}"></option>`).join('');
}

function renderList() {
  const all = B(), L = urut(all.filter(cocok)), T = L.slice(0, S.batas), o = own();
  $('n-daftar').textContent = all.length;
  $('chips').innerHTML = (S.cek && o ? `<button type="button" class="chip cekchip" aria-pressed="true" data-act="cek-off">Cover perlu dicek ✕</button>` : '') +
    [['', 'Semua', all.length], ...kats().map(k => [k, k, all.filter(b => (b.kategori || 'Tanpa kategori') === k).length])]
    .map(([v, l, c]) => `<button type="button" class="chip" aria-pressed="${S.kat === v}" data-act="kat" data-k="${esc(v)}">${esc(l)} ${c}</button>`).join('');
  const nCek = o ? all.filter(perluCek).length : 0;
  $('cek-cover').hidden = !nCek; $('cek-cover').textContent = `${nCek} cover perlu dicek`;
  if (!o) S.cek = false;
  $('f-st').value = S.st; $('urut').value = S.urut;
  $('cnt').textContent = S.loaded ? `${T.length} dari ${L.length} buku` : '';
  const tanpaPenulis = o ? 'Penulis belum diisi' : '–';
  $('tb').innerHTML = T.map(b => { const s = stOf(b.status), [kc] = katOf(b.kategori || 'Tanpa kategori'), pn = penulisOf(b.penulis);
    const jd = `<button type="button" class="rowbtn jd" data-act="lihat" data-id="${esc(b.id)}">${esc(rapi(b.judul))}</button>`;
    return `<tr data-act="lihat" data-id="${esc(b.id)}"><td class="no">${esc(b.no ?? '')}</td><th scope="row"><span class="jdw">${sampul(b, 'cv-s')}<span>${jd}${o && b.dipinjam ? `<br><span class="tag">Dipinjam ${esc(b.dipinjam)}</span>` : ''}</span></span></th>
    <td style="color:${pn || !o ? 'var(--muted)' : 'var(--pink)'}">${esc(pn || tanpaPenulis)}</td><td><span class="kt"><span class="dot" style="background:${kc}"></span>${esc(b.kategori || 'Tanpa kategori')}</span></td>
    <td style="padding-right:20px"><span class="sp" style="background:${s.c};color:${s.i}">${esc(s.v || s.l)}</span></td></tr>`; }).join('');
  $('cards').innerHTML = T.map(b => { const s = stOf(b.status), [kc] = katOf(b.kategori || 'Tanpa kategori'), pn = penulisOf(b.penulis);
    const isi = `${sampul(b, 'cv-m')}<span class="t"><span class="jd" style="display:block">${esc(rapi(b.judul))}</span><span class="a">${esc(pn || tanpaPenulis)}${o && b.dipinjam ? ' · dipinjam ' + esc(b.dipinjam) : ''}</span></span><span class="sp" style="flex:none;font-size:13px;padding:3px 10px;background:${s.c};color:${s.i}">${esc(s.l)}</span>`;
    return `<li><button type="button" class="bk" data-act="lihat" data-id="${esc(b.id)}">${isi}</button></li>`; }).join('');
  const msg = !S.loaded ? 'Memuat koleksi…' : !all.length ? (o ? 'Belum ada buku. Tekan Tambah buku untuk mulai.' : 'Belum ada buku di koleksi ini.') : !L.length ? 'Tidak ada buku yang cocok. Coba kata lain atau pilih Semua.' : '';
  for (const id of ['kosong', 'kosong2']) { $(id).textContent = msg; $(id).hidden = !msg; }
  const sisa = L.length - T.length; $('more').hidden = sisa <= 0; $('more').textContent = `Tampilkan ${sisa} buku lainnya`;
  S.rows = L;
  requestAnimationFrame(tandaiLebar);
}
function tandaiLebar() { document.querySelectorAll('.cvw img').forEach(im => { if (im.complete && im.naturalWidth > im.naturalHeight * 1.05) im.classList.add('lebar'); }); }

function renderPinjam() {
  if (!own()) { $('pj').innerHTML = ''; return; }
  const P = S.books.filter(b => b.dipinjam).sort((a, b) => (hari(b.tglPinjam) ?? -1) - (hari(a.tglPinjam) ?? -1));
  $('n-pj').textContent = P.length;
  $('pj').innerHTML = P.length ? P.map(b => { const h = hari(b.tglPinjam);
    const lama = h == null ? '<span class="warn">Tanggal pinjam belum diisi</span>' : `<span class="lama">${h === 0 ? 'Mulai hari ini' : h + ' hari'}</span> · sejak ${esc(tglTampil(b.tglPinjam))}`;
    return `<div class="cs pj"><div class="t"><p class="jd">${esc(rapi(b.judul))}</p><p class="note" style="margin-top:2px">${esc(b.dipinjam)}${b.catatan ? ' · ' + esc(b.catatan) : ''}</p><p class="note" style="margin-top:4px">${lama}</p></div>
    <div class="acts">${h == null ? `<button type="button" class="btn2 sm" data-act="edit" data-id="${esc(b.id)}" data-fokus="f-tgl">Isi tanggal</button>` : ''}<button type="button" class="btn2 sm" data-act="kembali" data-id="${esc(b.id)}">Sudah kembali</button></div></div>`; }).join('')
    : '<p class="note">Semua buku ada di rak.</p>';
}

function renderPenulis() {
  const m = {}; B().forEach(b => { const p = penulisOf(b.penulis); if (p) m[p] = (m[p] || 0) + 1; });
  const T = Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id')).slice(0, 5);
  $('pn').innerHTML = T.length ? T.map(([p, j]) => `<button type="button" class="cs pn" style="width:100%;text-align:left;cursor:pointer;font:inherit;color:inherit" data-act="cari" data-q="${esc(p)}"><span class="ini" aria-hidden="true">${esc(p.replace(/^(Prof\.|Dr\.)\s*/g, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase())}</span>
    <span style="flex:1"><span style="display:block;font-weight:700">${esc(p)}</span><span class="bar" style="display:block" aria-hidden="true"><i style="width:${j / T[0][1] * 100}%;background:#3FB6DA"></i></span></span><b style="font-size:24px">${j}</b></button>`).join('')
    : `<p class="note">${S.loaded ? 'Belum ada data penulis.' : 'Memuat…'}</p>`;
}

function renderWish() {
  const o = own();
  if (!o) { $('wl').innerHTML = ''; $('wish-kosong').hidden = true; return; }
  const W = [...BW()].sort((a, b) => PR.indexOf(prOf(a.prioritas)) - PR.indexOf(prOf(b.prioritas)) || String(a.dibuat || '').localeCompare(String(b.dibuat || '')));
  $('n-wish').textContent = S.loaded ? W.length : '–';
  const total = o ? W.reduce((t, w) => t + (Number(w.harga) || 0), 0) : 0;
  $('wish-sub').textContent = `Buku yang ingin kamu beli${total ? ' · perkiraan total ' + rupiah(total) : ''}. Hanya kamu yang bisa melihat wishlist ini.`;
  $('wl').innerHTML = W.map(w => `<li class="wc"><button type="button" class="wmain" data-act="lihat-w" data-id="${esc(w.id)}">${sampul(w, 'cv-m')}<span class="t"><span class="jd" style="display:block">${esc(rapi(w.judul))}</span><span class="a">${esc(penulisOf(w.penulis) || (o ? 'Penulis belum diisi' : '–'))}</span><span class="wm">${prPill(w)}${o && rupiah(w.harga) ? `<span class="hg">${esc(rupiah(w.harga))}</span>` : ''}</span></span></button>${o ? `<button type="button" class="btn2 sm wbeli" data-act="beli" data-id="${esc(w.id)}">Sudah dibeli</button>` : ''}</li>`).join('');
  const msg = !S.loaded ? 'Memuat…' : o && !S.wishOk ? 'Wishlist butuh Apps Script versi terbaru. Perbarui kodenya di Google Sheet lalu terapkan versi baru.' : !W.length ? (o ? 'Wishlist masih kosong. Tekan Tambah wishlist untuk mencatat buku yang ingin kamu beli.' : 'Belum ada buku di wishlist.') : '';
  $('wish-kosong').textContent = msg; $('wish-kosong').hidden = !msg;
  requestAnimationFrame(tandaiLebar);
}

function setView(v) {
  document.body.dataset.view = v;
  document.querySelectorAll('.mnav [data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === v ? 'page' : 'false'));
  const plus = document.querySelector('.mnav .plus'); if (plus) plus.setAttribute('aria-label', v === 'wishlist' ? 'Tambah wishlist' : 'Tambah buku');
}
const mobile = () => matchMedia('(max-width:899px)').matches;
function keDaftar() { if (mobile()) setView('koleksi'); setTimeout(() => { $('daftar').scrollIntoView({ block: 'start' }); }, 0); }

let tt = null, undoFn = null;
function toast(t, undo) {
  $('toast-t').textContent = t; undoFn = undo || null; $('toast-u').hidden = !undo; $('toast').hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; undoFn = null; }, undo ? 8000 : 3500);
}
$('toast-u').addEventListener('click', async () => { const f = undoFn; $('toast').hidden = true; undoFn = null; if (f) { try { await f(); toast('Dibatalkan.'); } catch (e) { toast(pesanGalat(e)); } } });

// ---------- sambungan ke Google Sheet ----------
const PESAN = {
  kunci_salah: 'Kunci pemilik tidak cocok.', terkunci_sementara: 'Terlalu banyak percobaan salah. Coba lagi 10 menit lagi.',
  kunci_belum_diatur: 'Kunci pemilik belum diatur di Google Sheet (menu Koleksi Buku › 2. Atur kunci pemilik).',
  belum_disiapkan: 'Data belum disiapkan di Google Sheet (menu Koleksi Buku › 1. Siapkan data).',
  buku_tidak_ada: 'Buku ini sudah tidak ada. Muat ulang halaman.', judul_kosong: 'Judul wajib diisi.', sibuk: 'Server sedang sibuk. Coba lagi sebentar.',
  wish_tidak_ada: 'Item wishlist ini sudah tidak ada. Muat ulang halaman.',
  kolom_wishlist_hilang: 'Tab Wishlist di Google Sheet tidak dikenali: kolom "id" atau "Judul Buku" hilang.',
  aksi_tidak_dikenal: 'Fitur ini butuh Apps Script versi terbaru. Perbarui kodenya lalu terapkan versi baru.',
  offline: 'Tidak ada internet. Coba lagi saat tersambung.', jaringan: 'Gagal menghubungi Google Sheet. Periksa internet lalu coba lagi.'
};
const pesanGalat = e => PESAN[e && e.code] || 'Terjadi kesalahan. Coba lagi.';
async function panggil(opt) {
  if (!API) throw Object.assign(new Error('api'), { code: 'api' });
  if (navigator.onLine === false) throw Object.assign(new Error('offline'), { code: 'offline' });
  let r;
  try {
    r = await fetch(opt.get ? API + (API.includes('?') ? '&' : '?') + 'aksi=katalog' : API,
      opt.get ? { method: 'GET', cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(opt.body) });
  } catch (x) { throw Object.assign(new Error('jaringan'), { code: 'jaringan' }); }
  let j = null; try { j = await r.json(); } catch (x) { j = null; }
  if (!j) throw Object.assign(new Error('jaringan'), { code: 'jaringan' });
  if (!j.ok) throw Object.assign(new Error(j.galat || 'server'), { code: j.galat || 'server' });
  return j;
}
const kirim = (aksi, extra) => panggil({ body: { aksi, kunci: S.kunci, ...extra } });

function simpanCache() {
  if (S.role === 'pemilik') ls.set(K_SEMUA, JSON.stringify({ buku: S.books, wish: S.wish, waktu: S.waktu }));
  ls.set(K_PUB, JSON.stringify({ buku: S.books.map(pubOf), waktu: S.waktu }));
}
function pakai(L, waktu, W) {
  S.books = L; S.wishOk = Array.isArray(W); S.wish = S.wishOk ? W : [];
  S.waktu = waktu || new Date().toISOString(); S.loaded = true; simpanCache(); render();
}
function setRole(r) { S.role = r; if (r !== 'pemilik') S.pv = false; applyRole(); }

async function ambil(paksa) {
  if (S.sibuk && !paksa) return;
  if (!API) { S.loaded = true; render(); return info('Alamat data belum diisi. Buka file config.js lalu tempel URL Web app dari Apps Script.'); }
  S.sibuk = true; S.ambilTerakhir = Date.now();
  try {
    if (S.kunci) {
      try { const j = await kirim('semua'); if (S.role !== 'pemilik') setRole('pemilik'); pakai(j.buku, j.waktu, j.wish); info(''); return; }
      catch (x) {
        if (x.code === 'kunci_salah' || x.code === 'kunci_belum_diatur') { keluar(true); toast('Kunci pemilik tidak berlaku lagi. Masuk ulang kalau perlu.'); }
        else throw x;
      }
    }
    const j = await panggil({ get: true }); pakai(j.buku, j.waktu, []); info('');
  } catch (x) {
    const ada = S.books.length;
    if (x.code === 'belum_disiapkan' || x.code === 'kunci_belum_diatur') info(PESAN[x.code]);
    else info(ada ? 'Sedang offline atau koneksi bermasalah — menampilkan data terakhir yang tersimpan di perangkat ini.' : 'Koleksi belum bisa dimuat. Periksa internetmu.', true);
    S.loaded = true; render();
  } finally { S.sibuk = false; }
}
function keluar(diam) {
  S.kunci = ''; ls.del(K_KUNCI); ls.del(K_SEMUA);
  S.books = S.books.map(pubOf); S.wish = []; setRole('tamu'); simpanCache();
  if (!diam) { toast('Kamu keluar dari mode pemilik di perangkat ini.'); ambil(true); }
}

// ---------- masuk sebagai pemilik ----------
document.addEventListener('click', e => { if (e.target.closest('[data-masuk]')) { tutupPop(false); bukaMasuk(); } });
function bukaMasuk() { $('f-kunci').value = ''; $('fm-err').hidden = true; $('dlg-masuk').showModal(); setTimeout(() => $('f-kunci').focus(), 30); }
$('tutup-masuk').addEventListener('click', () => $('dlg-masuk').close());
$('batal-masuk').addEventListener('click', () => $('dlg-masuk').close());
$('frm-masuk').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('f-kunci').value.trim(), err = t => { $('fm-err').textContent = t; $('fm-err').hidden = false; };
  if (k.length < 10) return err('Kunci pemilik minimal 10 karakter.');
  const btn = $('masuk'); btn.disabled = true; btn.textContent = 'Memeriksa…';
  try {
    const j = await panggil({ body: { aksi: 'semua', kunci: k } });
    S.kunci = k; ls.set(K_KUNCI, k); setRole('pemilik'); pakai(j.buku, j.waktu, j.wish); info('');
    $('dlg-masuk').close(); toast('Masuk sebagai pemilik. Sekarang kamu bisa menambah dan mengubah buku.');
  } catch (x) { err(x.code === 'api' ? 'Alamat data belum diisi di config.js.' : pesanGalat(x)); }
  finally { btn.disabled = false; btn.textContent = 'Masuk'; }
});
$('keluar').addEventListener('click', () => keluar(false));
$('lihat-tamu').addEventListener('click', () => { S.pv = true; applyRole(); scrollTo(0, 0); });
$('pv-x').addEventListener('click', () => { S.pv = false; applyRole(); scrollTo(0, 0); });

// ---------- detail buku ----------
const potong = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); const i = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! '), c.lastIndexOf('? ')); return (i > n * 0.5 ? c.slice(0, i + 1) : c.replace(/\s+\S*$/, '')) + ' …'; };
function modeDetail(w) {
  $('dlg-detail').dataset.mode = w ? 'wish' : 'buku';
  $('dd-sin-h').textContent = w ? 'Catatan' : 'Sinopsis';
  $('dd-ubah').textContent = w ? 'Ubah' : 'Ubah buku';
  $('dd-beli').hidden = !w;
  $('dd-extra').hidden = true; $('dd-extra').textContent = '';
  $('dd-sin-w').hidden = false;
}
function bukaDetail(b) {
  S.detail = b.id; S.detailW = null; modeDetail(false);
  const s = stOf(b.status), [kc, ink] = katOf(b.kategori || 'Tanpa kategori');
  $('dd-cv').innerHTML = sampul(b, 'cv-l');
  $('dd-judul').textContent = rapi(b.judul);
  $('dd-penulis').textContent = String(b.penulis || '').split('\n').map(rapi).filter(Boolean).join(', ') || 'Penulis belum diisi';
  $('dd-pill').innerHTML = `<span class="sp" style="background:${kc};color:${ink}">${esc(b.kategori || 'Tanpa kategori')}</span><span class="sp" style="background:${s.c};color:${s.i}">${esc(s.l)}</span>`;
  $('dd-pinjam').textContent = own() && b.dipinjam ? `Sedang dipinjam ${b.dipinjam}${b.tglPinjam ? ' sejak ' + tglTampil(b.tglPinjam) : ''}` : '';
  $('dd-pinjam').hidden = !$('dd-pinjam').textContent;
  $('dd-sin').textContent = b.sinopsis ? String(b.sinopsis).trim() : 'Sinopsis belum ditulis.';
  $('dd-sin').classList.toggle('kosong', !b.sinopsis);
  const gb = amanUrl(b.gb); $('dd-gb').hidden = !gb; if (gb) $('dd-gb').href = gb;
  const cekTeks = own() ? (b.cekCover === 'Ragu' ? 'Cover ini dipasang otomatis dan mungkin edisi lain. Cek, lalu ganti lewat Ubah buku kalau keliru.' : !b.cover ? 'Cover belum ada. Tekan Ubah buku untuk mencarinya.' : '') : '';
  $('dd-cek').textContent = cekTeks; $('dd-cek').hidden = !cekTeks;
  $('dlg-detail').showModal();
  requestAnimationFrame(tandaiLebar);
}
function bukaDetailW(w) {
  S.detailW = w.id; S.detail = null; modeDetail(true);
  const [kc, ink] = katOf(w.kategori || 'Tanpa kategori'), o = own();
  $('dd-cv').innerHTML = sampul(w, 'cv-l');
  $('dd-judul').textContent = rapi(w.judul);
  $('dd-penulis').textContent = String(w.penulis || '').split('\n').map(rapi).filter(Boolean).join(', ') || 'Penulis belum diisi';
  $('dd-pill').innerHTML = `<span class="sp" style="background:${kc};color:${ink}">${esc(w.kategori || 'Tanpa kategori')}</span>${prPill(w)}`;
  $('dd-pinjam').hidden = true;
  const ex = $('dd-extra'), hg = o ? rupiah(w.harga) : '', lk = o ? amanUrl(w.link) : '';
  if (hg) { const sp = document.createElement('span'); sp.textContent = 'Perkiraan harga ' + hg; ex.appendChild(sp); }
  if (lk) { const a = document.createElement('a'); a.className = 'lnk'; a.href = lk; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Buka link toko'; ex.appendChild(a); }
  ex.hidden = !ex.childNodes.length;
  $('dd-sin').textContent = o && w.catatan ? String(w.catatan).trim() : 'Belum ada catatan.';
  $('dd-sin').classList.toggle('kosong', !(o && w.catatan));
  $('dd-sin-w').hidden = !o;
  $('dd-cek').hidden = true;
  $('dd-gb').hidden = true;
  $('dlg-detail').showModal();
  requestAnimationFrame(tandaiLebar);
}
$('tutup-detail').addEventListener('click', () => $('dlg-detail').close());
$('dlg-detail').addEventListener('click', e => { if (e.target === $('dlg-detail')) $('dlg-detail').close(); });
$('dd-ubah').addEventListener('click', () => {
  if (S.detailW) { const w = S.wish.find(x => x.id === S.detailW); $('dlg-detail').close(); if (w) bukaForm(w, { wish: true }); return; }
  const b = S.books.find(x => x.id === S.detail); $('dlg-detail').close(); if (b) bukaForm(b);
});
$('dd-beli').addEventListener('click', () => { const id = S.detailW; $('dlg-detail').close(); if (id) beli(id); });
document.addEventListener('error', e => { const im = e.target; if (im && im.tagName === 'IMG' && im.parentElement && im.parentElement.classList.contains('cvw')) im.remove(); }, true);
document.addEventListener('load', e => { const im = e.target; if (im && im.tagName === 'IMG' && im.parentElement && im.parentElement.classList.contains('cvw') && im.naturalWidth > im.naturalHeight * 1.05) im.classList.add('lebar'); }, true);

// ---------- cover di formulir ----------
const KET = { OK: 'Dipasang otomatis dari Google Books.', Ragu: 'Dipasang otomatis, tapi mungkin edisi lain. Cek apakah sudah benar.',
  'Tidak ketemu': 'Belum ketemu otomatis. Coba cari lagi, atau tempel link gambar sendiri.', Dipilih: 'Dipilih dari Google Books.', Manual: 'Memakai link gambar sendiri.' };
function tampilCover() {
  const kv = ($('frm').querySelector('input[name=kat]:checked') || {}).value;
  const kat = kv === '__baru' ? $('f-katbaru').value : kv;
  $('cv-pra').innerHTML = sampul({ judul: $('f-judul').value || '?', kategori: kat || 'Tanpa kategori', cover: S.fc.cover }, 'cv-m');
  $('cv-hapus').hidden = !S.fc.cover;
  $('cv-ket').textContent = S.fc.cover ? (KET[S.fc.cekCover] || '') : (S.fc.cekCover === 'Tidak ketemu' ? KET['Tidak ketemu'] : 'Belum ada cover.');
}
$('cv-cari').addEventListener('click', async () => {
  const judul = $('f-judul').value.trim();
  if (!judul) { $('cv-ket').textContent = 'Isi judul dulu, baru cari cover.'; return $('f-judul').focus(); }
  const btn = $('cv-cari'); btn.disabled = true; btn.textContent = 'Mencari…'; $('cv-hasil').hidden = true;
  try {
    const j = await kirim('cariCover', { judul, penulis: $('f-penulis').value.trim() });
    const L = (j.hasil || []).filter(x => amanUrl(x.cover));
    if (!L.length) { $('cv-ket').textContent = 'Tidak ada hasil di Google Books. Coba ubah judul, atau tempel link gambar sendiri.'; return; }
    $('cv-hasil').innerHTML = '<p class="hint" style="grid-column:1/-1;margin:0">Pilih cover yang sesuai:</p>' + L.map((x, i) => `<button type="button" class="cv-pil" data-i="${i}"><span class="cvw cv-p"><img src="${esc(amanUrl(x.cover))}" alt="" referrerpolicy="no-referrer"></span><span class="cv-pt">${esc(x.judul)}</span><span class="cv-pm">${esc([x.penulis, x.terbit].filter(Boolean).join(' · '))}</span></button>`).join('');
    $('cv-hasil').hidden = false; S.cvL = L;
  } catch (x) { $('cv-ket').textContent = x.code === 'kunci_books_belum_ada' ? 'Kunci Google Books belum diatur di Apps Script.' : pesanGalat(x); }
  finally { btn.disabled = false; btn.textContent = 'Cari di Google Books'; }
});
$('cv-hasil').addEventListener('click', e => {
  const t = e.target.closest('.cv-pil'); if (!t) return;
  const x = (S.cvL || [])[+t.dataset.i]; if (!x) return;
  S.fc = { cover: amanUrl(x.cover), gb: amanUrl(x.gb), cekCover: 'Dipilih' };
  $('cv-hasil').hidden = true; $('f-cover').value = ''; tampilCover();
});
$('cv-hapus').addEventListener('click', () => { S.fc = { cover: '', gb: '', cekCover: '' }; $('f-cover').value = ''; tampilCover(); });
$('f-cover').addEventListener('input', e => {
  const v = e.target.value.trim();
  if (!v) { if (S.fc.cekCover === 'Manual') S.fc = { cover: '', gb: S.fc.gb, cekCover: '' }; return tampilCover(); }
  const u = amanUrl(v);
  if (u) { S.fc = { cover: u, gb: S.fc.gb, cekCover: 'Manual' }; tampilCover(); }
  else $('cv-ket').textContent = 'Link harus diawali https://';
});
$('f-judul').addEventListener('input', () => { if (!S.fc.cover) tampilCover(); });
document.addEventListener('click', e => {
  if (e.target.closest('#cek-cover')) { S.cek = true; S.kat = ''; S.st = ''; S.batas = 999; renderList(); keDaftar(); }
});

// ---------- formulir buku ----------
function fillSeg() {
  const K = [...new Set([...Object.keys(KC), ...kats().filter(k => k !== 'Tanpa kategori')])];
  $('f-kat').innerHTML = '<legend>Kategori</legend>' + K.map(k => `<label><input type="radio" name="kat" value="${esc(k)}"><span>${esc(k)}</span></label>`).join('') +
    '<label><input type="radio" name="kat" value="__baru"><span>+ Kategori baru</span></label>';
  $('f-st2').innerHTML = '<legend>Status baca</legend>' + ST.map(s => `<label><input type="radio" name="status" value="${s.v}"><span>${esc(s.l)}</span></label>`).join('');
}
function syncForm() {
  const kv = ($('frm').querySelector('input[name=kat]:checked') || {}).value;
  $('katbaru-w').hidden = kv !== '__baru';
  const sv = ($('frm').querySelector('input[name=status]:checked') || {}).value;
  $('st-hint').textContent = stOf(sv).h;
  $('tgl-w').hidden = !$('f-pinjam').value.trim();
  const j = norm($('f-judul').value), W = S.mode === 'wish';
  const dK = j && S.books.find(b => (W || b.id !== S.edit) && norm(b.judul) === j);
  const dW = j && S.wish.find(w => (!W || w.id !== S.edit) && norm(w.judul) === j);
  const t = W ? (dK ? `Buku ini sudah ada di koleksimu (no. ${dK.no ?? '-'}).` : dW ? 'Judul ini sudah ada di wishlist.' : '')
    : (dK ? `Judul ini sudah ada di koleksimu (no. ${dK.no ?? '-'}). Tetap bisa disimpan kalau memang punya dua.` : dW && !S.edit ? 'Judul ini ada di wishlist. Kalau sudah dibeli, tekan "Sudah dibeli" di wishlist supaya otomatis pindah ke koleksi.' : '');
  $('f-dup').hidden = !t; $('f-dup').textContent = t;
}
function bukaForm(b, opt) {
  if (!own()) return;
  opt = opt || {}; S.edit = b ? b.id : null; S.hapusSiap = false; fillSeg();
  const W = !!opt.wish; S.mode = W ? 'wish' : 'buku'; $('frm').dataset.mode = S.mode;
  $('dlg-t').textContent = W ? (b ? 'Ubah wishlist' : 'Tambah ke wishlist') : (b ? 'Ubah buku' : 'Tambah buku');
  const pr = $('frm').querySelector(`input[name=prioritas][value="${prOf(b && b.prioritas)}"]`); if (pr) pr.checked = true;
  $('f-harga').value = W && b && Number(b.harga) ? Number(b.harga).toLocaleString('id-ID') : '';
  $('f-link').value = W && b ? amanUrl(b.link) : '';
  $('f-cat').placeholder = W ? 'Misalnya: cari edisi hardcover' : 'Misalnya: belum disampul';
  $('f-judul').value = b ? rapi(b.judul) : ''; $('f-penulis').value = b ? (String(b.penulis || '').includes('\n') ? b.penulis.replace(/\n/g, '; ') : rapi(b.penulis)) : '';
  const kat = b ? (b.kategori || '') : (opt.kat || 'Novel');
  const kr = $('frm').querySelector(`input[name=kat][value="${CSS.escape(kat)}"]`); if (kr) kr.checked = true; else { const r = $('frm').querySelector('input[name=kat][value="__baru"]'); r.checked = true; $('f-katbaru').value = kat; }
  const sr = $('frm').querySelector(`input[name=status][value="${CSS.escape(b && !W ? b.status || 'Belum' : 'Belum')}"]`); if (sr) sr.checked = true;
  $('f-pinjam').value = b ? b.dipinjam || '' : ''; $('f-tgl').value = b ? b.tglPinjam || '' : ''; $('f-cat').value = b ? b.catatan || '' : '';
  $('f-sin').value = b ? b.sinopsis || '' : '';
  S.fc = { cover: b ? amanUrl(b.cover) : '', gb: b ? amanUrl(b.gb) : '', cekCover: b ? b.cekCover || '' : '' };
  $('f-cover').value = S.fc.cekCover === 'Manual' ? S.fc.cover : ''; $('cv-manual').open = false;
  $('cv-hasil').hidden = true; $('cv-hasil').innerHTML = ''; tampilCover();
  $('hapus').hidden = !b; $('hapus').textContent = hapusTeks(); $('f-err').hidden = true;
  syncForm(); $('dlg').showModal();
  setTimeout(() => { (opt.fokus && $(opt.fokus) && !$(opt.fokus).closest('[hidden]') ? $(opt.fokus) : $('f-judul')).focus(); }, 30);
}
const hapusTeks = () => (S.mode === 'wish' ? 'Hapus dari wishlist' : 'Hapus buku');
$('frm').addEventListener('input', e => { if (e.target.id === 'f-pinjam' && e.target.value.trim() && !$('f-tgl').value) $('f-tgl').value = today(); syncForm(); });
$('frm').addEventListener('change', syncForm);
const tutup = () => $('dlg').close();
$('tutup').addEventListener('click', tutup); $('batal').addEventListener('click', tutup);
const pasang = b => { const i = S.books.findIndex(x => x.id === b.id); if (i >= 0) S.books[i] = b; else S.books.push(b); simpanCache(); render(); };
const lepas = id => { S.books = S.books.filter(x => x.id !== id); simpanCache(); render(); };
const pasangW = w => { const i = S.wish.findIndex(x => x.id === w.id); if (i >= 0) S.wish[i] = w; else S.wish.push(w); simpanCache(); render(); };
const lepasW = id => { S.wish = S.wish.filter(x => x.id !== id); simpanCache(); render(); };

$('frm').addEventListener('submit', async e => {
  e.preventDefault();
  const err = t => { $('f-err').textContent = t; $('f-err').hidden = false; };
  const judul = $('f-judul').value.trim().replace(/\s+/g, ' ');
  if (!judul) { err('Judul wajib diisi.'); return $('f-judul').focus(); }
  let kat = ($('frm').querySelector('input[name=kat]:checked') || {}).value || '';
  if (kat === '__baru') { kat = $('f-katbaru').value.trim().replace(/\s+/g, ' '); if (!kat) { err('Tulis nama kategori barunya.'); return $('f-katbaru').focus(); } }
  if (S.mode === 'wish') return simpanWish(judul, kat, err);
  const lama = S.edit ? S.books.find(b => b.id === S.edit) : null;
  const pinjam = $('f-pinjam').value.trim();
  let penulis = $('f-penulis').value.trim().replace(/\s+/g, ' ');
  if (lama && String(lama.penulis || '').includes('\n') && penulis === lama.penulis.replace(/\n/g, '; ')) penulis = lama.penulis;
  else if (lama && penulis === rapi(lama.penulis)) penulis = lama.penulis;
  const data = { id: lama ? lama.id : '', judul: lama && judul === rapi(lama.judul) ? lama.judul : judul, penulis, kategori: kat,
    status: ($('frm').querySelector('input[name=status]:checked') || {}).value || 'Belum',
    dipinjam: pinjam, tglPinjam: pinjam ? ($('f-tgl').value || today()) : '', catatan: $('f-cat').value.trim(),
    sinopsis: $('f-sin').value.trim(), cover: S.fc.cover, gb: S.fc.gb, cekCover: S.fc.cekCover };
  const btn = $('simpan'); btn.disabled = true; btn.textContent = 'Menyimpan…'; $('f-err').hidden = true;
  try { const j = await kirim('simpan', { buku: data }); pasang(j.buku); tutup(); toast(lama ? 'Perubahan disimpan.' : 'Buku ditambahkan.'); }
  catch (x) { if (x.code === 'kunci_salah') { tutup(); keluar(true); toast(PESAN.kunci_salah + ' Masuk ulang sebagai pemilik.'); } else err(pesanGalat(x)); }
  finally { btn.disabled = false; btn.textContent = 'Simpan'; }
});

async function simpanWish(judul, kat, err) {
  const lama = S.edit ? S.wish.find(w => w.id === S.edit) : null;
  const linkMentah = $('f-link').value.trim(), link = amanUrl(linkMentah);
  if (linkMentah && !link) { err('Link toko harus diawali https://'); return $('f-link').focus(); }
  let penulis = $('f-penulis').value.trim().replace(/\s+/g, ' ');
  if (lama && penulis === rapi(lama.penulis)) penulis = lama.penulis;
  const data = { id: lama ? lama.id : '', judul: lama && judul === rapi(lama.judul) ? lama.judul : judul, penulis, kategori: kat,
    prioritas: ($('frm').querySelector('input[name=prioritas]:checked') || {}).value || 'Sedang',
    harga: $('f-harga').value.trim().replace(/[,.]\d{1,2}$/, '').replace(/\D/g, ''), link, catatan: $('f-cat').value.trim(),
    cover: S.fc.cover, gb: S.fc.gb, cekCover: S.fc.cekCover };
  const btn = $('simpan'); btn.disabled = true; btn.textContent = 'Menyimpan…'; $('f-err').hidden = true;
  try { const j = await kirim('simpanWish', { wish: data }); pasangW(j.wish); tutup(); toast(lama ? 'Perubahan disimpan.' : 'Ditambahkan ke wishlist.'); }
  catch (x) { if (x.code === 'kunci_salah') { tutup(); keluar(true); toast(PESAN.kunci_salah + ' Masuk ulang sebagai pemilik.'); } else err(pesanGalat(x)); }
  finally { btn.disabled = false; btn.textContent = 'Simpan'; }
}

async function beli(id, btn) {
  if (!own()) return;
  const w = S.wish.find(x => x.id === id); if (!w) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan…'; }
  try {
    const j = await kirim('beli', { id });
    S.wish = S.wish.filter(x => x.id !== id); pasang(j.buku);
    toast(`"${rapi(w.judul)}" masuk ke koleksi sebagai Belum dibaca.`, async () => { const r = await kirim('batalBeli', { bukuId: j.buku.id, wish: j.wish }); S.books = S.books.filter(x => x.id !== j.buku.id); pasangW(r.wish); });
  } catch (x) { if (btn) { btn.disabled = false; btn.textContent = 'Sudah dibeli'; } toast(pesanGalat(x)); }
}

$('hapus').addEventListener('click', async () => {
  if (!S.hapusSiap) { S.hapusSiap = true; $('hapus').textContent = 'Tekan sekali lagi untuk menghapus'; return; }
  if (S.mode === 'wish') {
    const w = S.wish.find(x => x.id === S.edit); if (!w) return;
    $('hapus').disabled = true; $('hapus').textContent = 'Menghapus…';
    try { const j = await kirim('hapusWish', { id: w.id }); lepasW(w.id); tutup(); const copy = j.wish; toast(`"${rapi(w.judul)}" dihapus dari wishlist.`, async () => { const r = await kirim('simpanWish', { wish: copy }); pasangW(r.wish); }); }
    catch (x) { $('f-err').textContent = pesanGalat(x); $('f-err').hidden = false; $('hapus').textContent = hapusTeks(); S.hapusSiap = false; }
    finally { $('hapus').disabled = false; }
    return;
  }
  const b = S.books.find(x => x.id === S.edit); if (!b) return;
  $('hapus').disabled = true; $('hapus').textContent = 'Menghapus…';
  try { const j = await kirim('hapus', { id: b.id }); lepas(b.id); tutup(); const copy = j.buku; toast(`"${rapi(b.judul)}" dihapus.`, async () => { const r = await kirim('simpan', { buku: copy }); pasang(r.buku); }); }
  catch (x) { $('f-err').textContent = pesanGalat(x); $('f-err').hidden = false; $('hapus').textContent = 'Hapus buku'; S.hapusSiap = false; }
  finally { $('hapus').disabled = false; }
});

// ---------- klik ----------
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act],[data-go],.add,.dl'); if (!t) return;
  if (t.classList.contains('add')) {
    if (t.classList.contains('plus') && document.body.dataset.view === 'wishlist') return bukaForm(null, { wish: true });
    return bukaForm(null, { kat: S.kat && S.kat !== 'Tanpa kategori' ? S.kat : 'Novel' });
  }
  if (t.classList.contains('dl')) return unduh(t);
  if (t.dataset.go) { setView(t.dataset.go); return scrollTo(0, 0); }
  const a = t.dataset.act;
  if (a === 'edit') { e.stopPropagation(); const b = S.books.find(x => x.id === t.dataset.id); if (b) bukaForm(b, { fokus: t.dataset.fokus }); }
  else if (a === 'lihat') { e.stopPropagation(); const b = B().find(x => x.id === t.dataset.id); if (b) bukaDetail(b); }
  else if (a === 'lihat-w') { e.stopPropagation(); const w = BW().find(x => x.id === t.dataset.id); if (w) bukaDetailW(w); }
  else if (a === 'tambah-w') bukaForm(null, { wish: true });
  else if (a === 'beli') beli(t.dataset.id, t);
  else if (a === 'kat') { S.kat = t.dataset.k; S.batas = 30; renderList(); }
  else if (a === 'cek-off') { S.cek = false; S.batas = 30; renderList(); }
  else if (a === 'lihat-kat') { S.kat = t.dataset.k; S.st = ''; S.batas = 30; renderList(); keDaftar(); }
  else if (a === 'tambah-kat') bukaForm(null, { kat: t.dataset.k });
  else if (a === 'lihat-st') { S.st = S.st === t.dataset.s && !mobile() ? '' : t.dataset.s; S.kat = ''; S.batas = 30; renderList(); keDaftar(); }
  else if (a === 'cari') { S.q = t.dataset.q; $('cari').value = S.q; S.kat = ''; S.st = ''; S.batas = 30; renderList(); keDaftar(); }
  else if (a === 'kembali') {
    if (!own()) return;
    const b = S.books.find(x => x.id === t.dataset.id); if (!b) return; t.disabled = true; t.textContent = 'Menyimpan…';
    const prev = { dipinjam: b.dipinjam, tglPinjam: b.tglPinjam || '' };
    try { const j = await kirim('ubah', { id: b.id, data: { dipinjam: '', tglPinjam: '' } }); pasang(j.buku);
      toast(`"${rapi(b.judul)}" sudah kembali ke rak.`, async () => { const r = await kirim('ubah', { id: b.id, data: prev }); pasang(r.buku); }); }
    catch (x) { t.disabled = false; t.textContent = 'Sudah kembali'; toast(pesanGalat(x)); }
  }
});
$('more').addEventListener('click', () => { S.batas += 60; renderList(); });
$('cari').addEventListener('input', e => { S.q = e.target.value; S.batas = 30; renderList(); if (S.q && mobile() && document.body.dataset.view !== 'koleksi') setView('koleksi'); });
$('f-st').addEventListener('change', e => { S.st = e.target.value; S.batas = 30; renderList(); });
$('urut').addEventListener('change', e => { S.urut = e.target.value; renderList(); });

// ---------- excel ----------
let xlsxP = null;
const loadXlsx = () => xlsxP || (xlsxP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => { xlsxP = null; no(); }; document.head.appendChild(s); }));
async function unduh(btn) {
  if (!own() || !S.loaded) return toast('Data belum siap diunduh.');
  btn.disabled = true;
  try {
    const X = await loadXlsx();
    const rows = [...S.books].sort((a, b) => (+a.no || 0) - (+b.no || 0)).map(b => ({ 'no': b.no ?? '', 'Judul Buku': b.judul || '', 'Penulis': b.penulis || '', 'Kategori': b.kategori || '', 'Status Baca': b.status || '', 'Dipinjam': b.dipinjam || '', 'Tanggal Pinjam': b.tglPinjam || '', 'Catatan': b.catatan || '' }));
    const ws = X.utils.json_to_sheet(rows); ws['!cols'] = [{ wch: 5 }, { wch: 48 }, { wch: 32 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 24 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Koleksi');
    if (S.wish.length) {
      const wr = [...S.wish].sort((a, b) => PR.indexOf(prOf(a.prioritas)) - PR.indexOf(prOf(b.prioritas))).map(w => ({ 'Judul Buku': w.judul || '', 'Penulis': w.penulis || '', 'Kategori': w.kategori || '', 'Prioritas': prOf(w.prioritas), 'Perkiraan Harga': Number(w.harga) || '', 'Link Toko': w.link || '', 'Catatan': w.catatan || '' }));
      const ww = X.utils.json_to_sheet(wr); ww['!cols'] = [{ wch: 48 }, { wch: 32 }, { wch: 18 }, { wch: 10 }, { wch: 16 }, { wch: 40 }, { wch: 24 }];
      X.utils.book_append_sheet(wb, ww, 'Wishlist');
    }
    const buf = X.write(wb, { type: 'array', bookType: 'xlsx' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = `Koleksi buku ${today()}.xlsx`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast('File Excel diunduh.');
  } catch (x) { toast('Gagal membuat file Excel. Periksa internet lalu coba lagi.'); }
  finally { btn.disabled = false; }
}

// ---------- mulai ----------
{
  const c = S.kunci ? bacaCache(K_SEMUA) : null, p = c || bacaCache(K_PUB);
  if (p) { S.books = c ? c.buku : p.buku.map(pubOf); S.wish = c && Array.isArray(c.wish) ? c.wish : []; S.waktu = p.waktu || ''; S.loaded = true; }
  S.role = S.kunci && c ? 'pemilik' : 'tamu';
}
applyRole();
ambil();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - S.ambilTerakhir > 60000 && !$('dlg').open) ambil(); });
addEventListener('online', () => ambil());
setInterval(() => { renderPinjam(); $('tgl').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }, 600000);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
}
