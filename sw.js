// Penyimpan offline untuk aplikasi Koleksi Buku.
const VERSI = 'koleksi-buku-v3';
const simpan = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return res; };
const INTI = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(INTI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Halaman dan config.js: ambil yang terbaru dulu, pakai simpanan kalau offline.
    if (req.mode === 'navigate' || url.pathname.endsWith('/config.js') || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
      e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => simpan(req, r))
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
      return;
    }
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => simpan(req, res))));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(res => simpan(req, res)).catch(() => hit);
      return hit || net;
    }));
  }
  // Data dari Google Apps Script tidak disimpan di sini; aplikasi menyimpannya sendiri.
});
