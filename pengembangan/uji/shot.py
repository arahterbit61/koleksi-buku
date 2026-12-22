"""Tangkapan layar dashboard dengan data asli (cover tidak dimuat karena jaringan uji memblokir Google Books).
Pemakaian: python3 shot.py <awalan-nama-file>"""
import json, os, sys
from playwright.sync_api import sync_playwright
awal = sys.argv[1] if len(sys.argv) > 1 else 'now'
full = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'katalog_contoh.json')))
PUB = ['id', 'no', 'judul', 'penulis', 'kategori', 'status', 'cover', 'gb', 'sinopsis']
pub = [{k: b[k] for k in PUB} for b in full]
# beberapa contoh peminjaman dan wishlist supaya bagian pemilik terisi
for b in full:
    if b['no'] in (12, 26, 40):
        b['dipinjam'] = {12: 'Rani', 26: 'Dimas', 40: 'Sari'}[b['no']]; b['tglPinjam'] = {12: '2026-12-01', 26: '2026-12-15', 40: '2026-12-20'}[b['no']]
WISH = [
    {'id': 'w1', 'judul': 'Laut Bercerita', 'penulis': 'Leila S. Chudori', 'kategori': 'Novel', 'prioritas': 'Tinggi', 'harga': '115000', 'link': 'https://contoh.org/a', 'catatan': '', 'cover': '', 'gb': '', 'cekCover': '', 'dibuat': '2026-12-22T10:00:00.000Z', 'diubah': ''},
    {'id': 'w2', 'judul': 'Sapiens', 'penulis': 'Yuval Noah Harari', 'kategori': 'Edukasi', 'prioritas': 'Sedang', 'harga': '139000', 'link': '', 'catatan': '', 'cover': '', 'gb': '', 'cekCover': '', 'dibuat': '2026-12-22T10:01:00.000Z', 'diubah': ''},
    {'id': 'w3', 'judul': 'Cantik Itu Luka', 'penulis': 'Eka Kurniawan', 'kategori': 'Novel', 'prioritas': 'Rendah', 'harga': '', 'link': '', 'catatan': '', 'cover': '', 'gb': '', 'cekCover': '', 'dibuat': '2026-12-22T10:02:00.000Z', 'diubah': ''},
]
URL = 'http://127.0.0.1:8080/'


def siapkan(pg, owner):
    pg.route('**/books.google.com/**', lambda r: r.abort())
    pg.route('**/fonts.googleapis.com/**', lambda r: r.continue_())

    def api(route):
        req = route.request
        if req.method == 'GET':
            body = {'ok': True, 'buku': pub, 'waktu': '2026-12-22T12:00:00Z'}
        else:
            body = {'ok': True, 'buku': full, 'wish': WISH, 'waktu': '2026-12-22T12:00:00Z'}
        route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
    pg.route('http://127.0.0.1:8099/**', api)


with sync_playwright() as p:
    b = p.chromium.launch()
    for nama, vp, owner, tema, penuh in [
        ('desk', {'width': 1440, 'height': 900}, True, 'light', True),
        ('desk-dark', {'width': 1440, 'height': 900}, True, 'dark', False),
        ('hp', {'width': 390, 'height': 844}, True, 'light', False),
        ('hp-tamu', {'width': 390, 'height': 844}, False, 'light', True),
    ]:
        ctx = b.new_context(viewport=vp, is_mobile=vp['width'] < 500, has_touch=vp['width'] < 500)
        if owner: ctx.add_init_script("localStorage.setItem('kb-kunci','kunci-uji-1234')")
        ctx.add_init_script(f"localStorage.setItem('kb-tema','{tema}')")
        pg = ctx.new_page(); siapkan(pg, owner)
        pg.goto(URL); pg.wait_for_function("document.querySelectorAll('#tb tr').length > 0", timeout=10000); pg.wait_for_timeout(600)
        pg.screenshot(path=f'{awal}-{nama}.png', full_page=penuh)
        if nama == 'desk':
            pg.evaluate("document.querySelector('#tb .rowbtn').click()"); pg.wait_for_timeout(200)
            pg.screenshot(path=f'{awal}-detail.png')
            pg.evaluate("document.getElementById('dlg-detail').close(); document.querySelector('.find .add').click()"); pg.wait_for_timeout(200)
            pg.screenshot(path=f'{awal}-form.png')
        if nama == 'hp':
            pg.click('.mnav [data-go=koleksi]'); pg.wait_for_timeout(200); pg.screenshot(path=f'{awal}-hp-koleksi.png')
            pg.click('.mnav [data-go=wishlist]'); pg.wait_for_timeout(200); pg.screenshot(path=f'{awal}-hp-wish.png')
        ctx.close()
    b.close()
print('selesai')
