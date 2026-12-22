import json, urllib.request
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8080/'
K = 'rak-buku-rahasia-2026'
res = []


def ok(c, m):
    res.append((bool(c), m)); print(('ok  - ' if c else 'GAGAL - ') + m)


def sheet(tab):
    d = json.loads(urllib.request.urlopen('http://127.0.0.1:8099/__sheet').read())
    return d if tab == 'Koleksi' else None


vis = lambda pg, sel: pg.evaluate(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); return !!e && !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length); }})()")
teks = lambda pg, sel: pg.evaluate(f"(document.querySelector({json.dumps(sel)}) || {{}}).innerText || ''")
BLOKIR = ('ERR_TUNNEL_CONNECTION_FAILED', '403')

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and not any(x in m.text for x in BLOKIR) and errs.append(m.text))
    pg.goto(URL); pg.wait_for_function("document.querySelectorAll('#tb tr').length > 0", timeout=10000)
    ok(not vis(pg, '.side a[href="#wishlist"]') and not vis(pg, '#wishlist'), 'pengunjung: menu & bagian Wishlist tidak ada')

    # masuk sebagai pemilik
    pg.click('.side-masuk'); pg.fill('#f-kunci', K); pg.click('#masuk')
    pg.wait_for_function("document.body.dataset.role === 'pemilik'", timeout=6000)
    n0 = int(pg.inner_text('#n-total'))
    ok(vis(pg, '.side a[href="#wishlist"]') and 'Wishlist masih kosong' in teks(pg, '#wish-kosong') and vis(pg, '[data-act=tambah-w]'), 'pemilik: menu Wishlist, ajakan mengisi & tombol tambah muncul')

    # tambah item 1
    pg.click('[data-act=tambah-w]'); pg.wait_for_timeout(150)
    ok(pg.inner_text('#dlg-t') == 'Tambah ke wishlist', 'formulir wishlist: judul dialog benar')
    ok(vis(pg, '#f-pr') and vis(pg, '#f-harga') and vis(pg, '#f-link') and not vis(pg, '#f-st2') and not vis(pg, '#f-sin') and not vis(pg, '#f-pinjam'),
       'formulir wishlist: ada prioritas/harga/link, tanpa status/sinopsis/peminjam')
    ok(pg.evaluate("document.querySelector('input[name=prioritas]:checked').value") == 'Sedang', 'prioritas bawaan Sedang')
    pg.fill('#f-judul', 'Laut Bercerita'); pg.wait_for_timeout(100)
    ok('sudah ada di koleksimu' in teks(pg, '#f-dup'), 'judul yang sudah dimiliki: peringatan muncul')
    pg.fill('#f-judul', 'Laskar Pelangi'); pg.fill('#f-penulis', 'Andrea Hirata')
    pg.check('input[name=prioritas][value=Tinggi]', force=True)
    pg.fill('#f-harga', '89.000'); pg.fill('#f-link', 'toko.contoh/laskar'); pg.fill('#f-cat', 'cari edisi hardcover')
    pg.click('#simpan'); pg.wait_for_selector('#f-err:not([hidden])', timeout=3000)
    ok('https' in pg.inner_text('#f-err'), 'link toko tanpa https ditolak dengan pesan jelas')
    pg.fill('#f-link', 'https://toko.contoh/laskar')
    pg.click('#simpan'); pg.wait_for_function("!document.getElementById('dlg').open", timeout=6000)
    ok(pg.inner_text('#n-wish') == '1' and 'Laskar Pelangi' in teks(pg, '#wl') and 'Prioritas tinggi' in teks(pg, '#wl') and 'Rp 89.000' in teks(pg, '#wl'), 'item tampil: judul, prioritas tinggi, Rp 89.000')
    ok(int(pg.inner_text('#n-total')) == n0, 'total koleksi tidak berubah karena wishlist')

    # item 2 (rendah) lalu item 3 (sedang): urutan Tinggi, Sedang, Rendah
    for j, pr in [('Filosofi Teras', 'Rendah'), ('Cantik Itu Luka', 'Sedang')]:
        pg.click('[data-act=tambah-w]'); pg.wait_for_timeout(100)
        pg.fill('#f-judul', j); pg.check(f'input[name=prioritas][value={pr}]', force=True)
        pg.click('#simpan'); pg.wait_for_function("!document.getElementById('dlg').open", timeout=6000)
    urut = pg.evaluate("[...document.querySelectorAll('#wl .wc .jd')].map(e => e.innerText)")
    ok(urut == ['Laskar Pelangi', 'Cantik Itu Luka', 'Filosofi Teras'], 'urutan menurut prioritas: ' + ', '.join(urut))
    ok('perkiraan total Rp 89.000' in teks(pg, '#wish-sub') and 'Hanya kamu' in teks(pg, '#wish-sub'), 'ringkasan: perkiraan total harga & keterangan khusus pemilik')

    # detail
    pg.click('#wl .wmain >> nth=0'); pg.wait_for_timeout(200)
    ok(pg.evaluate("document.getElementById('dlg-detail').open") and pg.inner_text('#dd-sin-h') == 'CATATAN' or pg.inner_text('#dd-sin-h').lower() == 'catatan', 'detail wishlist terbuka dengan bagian Catatan')
    ok('hardcover' in pg.inner_text('#dd-sin') and 'Perkiraan harga Rp 89.000' in pg.inner_text('#dd-extra') and vis(pg, '#dd-extra a'), 'detail: catatan, harga, link toko')
    ok(vis(pg, '#dd-beli') and not vis(pg, '#dd-gb') and pg.inner_text('#dd-ubah') == 'Ubah', 'detail: tombol Sudah dibeli & Ubah, tanpa link Google Books')
    pg.screenshot(path='w_detail_desk.png')
    pg.click('#dd-ubah'); pg.wait_for_timeout(150)
    ok(pg.inner_text('#dlg-t') == 'Ubah wishlist' and pg.input_value('#f-harga') == '89.000' and pg.input_value('#f-link') == 'https://toko.contoh/laskar', 'ubah wishlist: isian terisi')
    ok(pg.inner_text('#hapus') == 'Hapus dari wishlist', 'tombol hapus berlabel wishlist')
    pg.fill('#f-harga', '95000'); pg.click('#simpan'); pg.wait_for_function("!document.getElementById('dlg').open", timeout=6000)
    ok('Rp 95.000' in teks(pg, '#wl'), 'harga diubah tersimpan')

    # formulir buku tetap normal setelah mode wishlist
    pg.click('.find .add'); pg.wait_for_timeout(150)
    ok(pg.inner_text('#dlg-t') == 'Tambah buku' and vis(pg, '#f-st2') and not vis(pg, '#f-pr') and vis(pg, '#f-sin'), 'formulir buku kembali normal')
    pg.fill('#f-judul', 'laskar pelangi'); pg.wait_for_timeout(100)
    ok('ada di wishlist' in teks(pg, '#f-dup'), 'menambah buku yang ada di wishlist: diingatkan pakai Sudah dibeli')
    pg.click('#batal')

    # detail buku tetap normal
    pg.evaluate("document.querySelector('#tb .rowbtn').click()"); pg.wait_for_timeout(150)
    ok(pg.inner_text('#dd-sin-h').lower() == 'sinopsis' and not vis(pg, '#dd-beli') and pg.inner_text('#dd-ubah') == 'Ubah buku' and not vis(pg, '#dd-extra'), 'detail buku kembali normal')
    pg.evaluate("document.getElementById('dlg-detail').close()")

    # sudah dibeli + urungkan
    pg.click('#wl [data-act=beli] >> nth=0')
    pg.wait_for_function(f"document.getElementById('n-total').textContent === '{n0 + 1}'", timeout=6000)
    ok(pg.inner_text('#n-wish') == '2' and 'masuk ke koleksi' in pg.inner_text('#toast-t'), 'Sudah dibeli: koleksi +1, wishlist 2, pesan jelas')
    pg.click('#toast-u'); pg.wait_for_function(f"document.getElementById('n-total').textContent === '{n0}'", timeout=6000)
    ok(pg.inner_text('#n-wish') == '3' and 'Laskar Pelangi' in teks(pg, '#wl'), 'urungkan Sudah dibeli: kembali ke wishlist')
    pg.wait_for_timeout(300)
    pg.click('#wl [data-act=beli] >> nth=0')
    pg.wait_for_function(f"document.getElementById('n-total').textContent === '{n0 + 1}'", timeout=6000)
    kol = sheet('Koleksi'); h = kol[0]
    baris = [r for r in kol if 'Laskar Pelangi' in str(r)]
    ok(len(baris) == 1 and baris[0][h.index('Status Baca')] == 'Belum' and baris[0][h.index('Penulis')] == 'Andrea Hirata', 'buku yang dibeli tertulis di tab Koleksi, status Belum')

    # hapus + urungkan
    pg.click('#wl .wmain >> nth=0'); pg.wait_for_timeout(150); pg.click('#dd-ubah'); pg.wait_for_timeout(150)
    pg.click('#hapus'); pg.click('#hapus'); pg.wait_for_function("!document.getElementById('dlg').open", timeout=6000)
    ok(pg.inner_text('#n-wish') == '1', 'hapus dari wishlist')
    pg.click('#toast-u'); pg.wait_for_function("document.getElementById('n-wish').textContent === '2'", timeout=6000)
    ok(True, 'urungkan hapus wishlist')

    # pratinjau pengunjung
    pg.click('#lihat-tamu'); pg.wait_for_timeout(200)
    ok(not vis(pg, '#wishlist') and not vis(pg, '.side a[href="#wishlist"]') and 'Cantik Itu Luka' not in pg.evaluate('document.body.innerText'), 'pratinjau pengunjung: wishlist tidak terlihat sama sekali')
    pg.click('#pv-x'); pg.wait_for_timeout(150)
    ok(vis(pg, '#wishlist'), 'kembali ke mode pemilik: wishlist terlihat lagi')
    pg.screenshot(path='w_owner_desk.png', full_page=True)

    # data publik dari server
    pub = json.loads(urllib.request.urlopen('http://127.0.0.1:8099/exec?aksi=katalog').read())
    ok('wish' not in pub and not any(k in json.dumps(pub) for k in ['Cantik Itu Luka', 'Filosofi Teras', 'hardcover', '95000', 'toko.contoh']), 'katalog publik: wishlist tidak dikirim sama sekali')

    # keluar: tidak ada data pribadi wishlist di perangkat
    pg.click('#keluar'); pg.wait_for_timeout(800)
    store = pg.evaluate("JSON.stringify(localStorage)")
    ok(not any(k in store for k in ['Cantik Itu Luka', 'hardcover', '95000', 'toko.contoh']), 'keluar: tidak ada data wishlist tersisa di perangkat')
    ok(not vis(pg, '#wishlist'), 'keluar: wishlist tersembunyi lagi')
    ok(not errs, 'tanpa galat di konsol: ' + '; '.join(errs[:3]))

    # HP
    for w, h in [(390, 844), (360, 780), (320, 640)]:
        m = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
        mp = m.new_page(); merr = []
        mp.on('pageerror', lambda e: merr.append(str(e)))
        mp.goto(URL); mp.wait_for_function("document.querySelectorAll('#cards li').length > 0", timeout=10000)
        nav = mp.evaluate("[...document.querySelectorAll('.mnav button')].filter(b => b.offsetWidth).map(b => b.innerText.trim() || b.getAttribute('aria-label'))")
        ok(nav == ['Beranda', 'Koleksi'], f'HP {w}px pengunjung: menu bawah {nav}')
        if w == 390: mp.screenshot(path='w_m_tamu.png')
        mp.evaluate("document.querySelector('.kaki [data-masuk]').click()"); mp.wait_for_timeout(150)
        mp.fill('#f-kunci', K); mp.click('#masuk'); mp.wait_for_function("document.body.dataset.role === 'pemilik'", timeout=6000)
        nav = mp.evaluate("[...document.querySelectorAll('.mnav button')].filter(b => b.offsetWidth).map(b => b.innerText.trim() || b.getAttribute('aria-label'))")
        ok(nav == ['Beranda', 'Koleksi', 'Tambah buku', 'Wishlist', 'Dipinjam'], f'HP {w}px pemilik: menu bawah {nav}')
        potong = mp.evaluate("[...document.querySelectorAll('.mnav button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.innerText)")
        ok(not potong, f'HP {w}px: label menu tidak terpotong {potong}')
        mp.click('.mnav [data-go=wishlist]'); mp.wait_for_timeout(150)
        ok(vis(mp, '#wishlist') and not vis(mp, '#daftar') and not vis(mp, '.hero') and mp.evaluate("document.querySelectorAll('#wl .wc').length") == 2, f'HP {w}px: tab Wishlist hanya menampilkan wishlist')
        mp.click('.mnav .plus'); mp.wait_for_timeout(150)
        ok(mp.inner_text('#dlg-t') == 'Tambah ke wishlist', f'HP {w}px: tombol + di tab Wishlist menambah ke wishlist')
        if w == 390: mp.screenshot(path='w_m_form.png')
        mp.click('#batal')
        lebar = mp.evaluate("document.documentElement.scrollWidth <= innerWidth")
        ok(lebar, f'HP {w}px: tidak ada geser ke samping')
        if w == 390: mp.screenshot(path='w_m_owner.png')
        mp.click('.mnav [data-go=dipinjam]'); mp.wait_for_timeout(150)
        ok(vis(mp, '#dipinjam') and not vis(mp, '#penulis') and not vis(mp, '#wishlist') and not vis(mp, '.hero'), f'HP {w}px: tab Dipinjam hanya menampilkan pinjaman')
        mp.click('#keluar'); mp.wait_for_timeout(600)
        ok(mp.evaluate("document.body.dataset.view") == 'beranda' and not vis(mp, '.mnav [data-go=wishlist]'), f'HP {w}px: keluar kembali ke Beranda, tab Wishlist hilang')
        ok(not merr, f'HP {w}px: tanpa galat')
        m.close()
    # gelap
    d = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark', is_mobile=True, has_touch=True)
    dp = d.new_page(); dp.goto(URL); dp.evaluate("localStorage.setItem('kb-tema','dark')"); dp.reload()
    dp.wait_for_function("document.querySelectorAll('#cards li').length > 0", timeout=10000)
    dp.screenshot(path='w_m_dark.png')
    b.close()
print('LULUS' if all(c for c, _ in res) else 'ADA YANG GAGAL')
