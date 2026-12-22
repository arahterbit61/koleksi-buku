import json, os, sys
from playwright.sync_api import sync_playwright
full = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'katalog_contoh.json')))
PUB = ['id','no','judul','penulis','kategori','status','cover','gb','sinopsis']
pub = [{k: b[k] for k in PUB} for b in full]
URL = 'http://127.0.0.1:8080/'
JS = r"""
async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const masalah = [];
  const mob = matchMedia('(max-width:899px)').matches;
  if (mob) { document.querySelector('.mnav [data-go=koleksi]').click(); await sleep(50); }
  for (let i = 0; i < 5 && !document.getElementById('more').hidden; i++) { document.getElementById('more').click(); await sleep(30); }
  const tombol = [...document.querySelectorAll(mob ? '#cards [data-act=lihat]' : '#tb .rowbtn[data-act=lihat]')];
  const ids = tombol.map(t => t.dataset.id);
  const kena = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  // daftar
  for (const w of document.querySelectorAll(mob ? '#cards .bk' : '#tb .jdw')) {
    const cv = w.querySelector('.cvw').getBoundingClientRect(), t = (mob ? w.querySelector('.t') : w.lastElementChild).getBoundingClientRect();
    if (cv.right > t.left + 0.5) masalah.push('daftar: cover menimpa judul ' + (w.closest('[data-id]') || w).dataset.id);
    if (w.scrollWidth > w.clientWidth + 1 && mob) masalah.push('daftar: kartu melebar ' + w.dataset.id);
  }
  for (const id of ids) {
    document.querySelector(`${mob ? '#cards' : '#tb .rowbtn'}[data-act=lihat][data-id="${id}"], ${mob ? '#cards ' : '#tb '}[data-act=lihat][data-id="${id}"]`).click();
    await sleep(15);
    const dlg = document.getElementById('dlg-detail');
    if (!dlg.open) { masalah.push(id + ': detail tidak terbuka'); continue; }
    const d = dlg.getBoundingClientRect(), cv = document.querySelector('#dd-cv .cvw').getBoundingClientRect(), info = document.querySelector('.dd-info').getBoundingClientRect();
    const h2 = document.getElementById('dd-judul'), hr = h2.getBoundingClientRect(), x = document.getElementById('tutup-detail').getBoundingClientRect();
    const baris = getComputedStyle(document.querySelector('.dd-atas')).flexDirection === 'row';
    if (baris ? cv.right + 8 > info.left : cv.bottom + 4 > info.top) masalah.push(id + ': cover menimpa info');
    if (cv.width < 140) masalah.push(id + ': cover menyusut ' + Math.round(cv.width));
    if (h2.scrollWidth > h2.clientWidth + 1) masalah.push(id + ': judul terpotong');
    if (kena(x, hr)) masalah.push(id + ': tombol tutup menimpa judul');
    if (info.right > d.right - 4 || hr.right > d.right - 4) masalah.push(id + ': info keluar dialog');
    if (d.left < -1 || d.right > innerWidth + 1) masalah.push(id + ': dialog keluar layar');
    for (const el of document.querySelectorAll('#dd-pill .sp, #dd-penulis')) { const r = el.getBoundingClientRect(); if (r.right > d.right - 4) masalah.push(id + ': ' + el.id + ' keluar'); }
    const sin = document.getElementById('dd-sin'); if (sin.scrollWidth > sin.clientWidth + 1) masalah.push(id + ': sinopsis melebar');
    const df = document.querySelector('#dlg-detail .df').getBoundingClientRect(); if (df.bottom > innerHeight + 1) masalah.push(id + ': tombol bawah tidak terlihat');
    dlg.close();
  }
  return { jumlah: ids.length, masalah };
}
"""
def jalan(w, h, owner):
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600)
        if owner: ctx.add_init_script("localStorage.setItem('kb-kunci','kunci-uji-1234')")
        pg = ctx.new_page()
        pg.route('**/books.google.com/**', lambda r: r.abort())
        pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        def api(route):
            req = route.request
            body = {'ok': True, 'buku': full if (req.method == 'POST') else pub, 'waktu': '2026-12-22T00:00:00Z'}
            route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
        pg.route('http://127.0.0.1:8099/**', api)
        pg.goto(URL); pg.wait_for_function("document.getElementById('n-total').textContent === '%d'" % len(full), timeout=10000)
        if owner: pg.wait_for_function("document.body.dataset.role === 'pemilik'", timeout=5000)
        r = pg.evaluate(JS)
        b.close(); return r
hasil = {}
for w, h in [(1440, 900), (1280, 800), (1049, 1047), (900, 900), (820, 1180), (768, 1024), (640, 900), (414, 896), (375, 812), (360, 740), (320, 640)]:
    for owner in (False, True):
        r = jalan(w, h, owner)
        k = f"{w}x{h} {'pemilik' if owner else 'tamu'}"
        hasil[k] = r
        print(k, 'buku', r['jumlah'], 'masalah', len(r['masalah']), r['masalah'][:6])
