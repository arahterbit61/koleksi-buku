// Server tiruan "script.google.com": menjalankan Code.gs asli, meniru pengalihan 302 Apps Script.
const http = require('http'), { makeEnv } = require('./mock_gas');
const raw = require('./data/sheet1_contoh.json');
const rows = raw.map(r => { const x = r.slice(); while (x.length < 8) x.push(''); return x; });
const vol = (id, title, authors) => ({ id, volumeInfo: { title, authors, publisher: 'Gramedia', publishedDate: '2018', imageLinks: { thumbnail: 'http://x' } } });
const books = url => /intitle:bumi/i.test(decodeURIComponent(url)) ? { code: 200, body: { items: [vol('Eud3DwAAQBAJ', 'BUMI', ['Tere Liye']), vol('nVL-EAAAQBAJ', 'ILY - Serial Bumi #15', ['Tere Liye'])] } } : { code: 200, body: { totalItems: 0 } };
const env = makeEnv(rows, { books });
env.ctx.siapkanData(); env.nextPrompt = 'rak-buku-rahasia-2026'; env.ctx.aturKunci(); env.props.BOOKS_KEY = 'KUNCI-TES';
const store = {}; let n = 0; let delay = Number(process.env.DELAY || 300);
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (u.pathname === '/exec' && req.method === 'GET') {
    const out = JSON.stringify(env.get(Object.fromEntries(u.searchParams)));
    return setTimeout(() => { res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(out); }, delay);
  }
  if (u.pathname === '/exec' && req.method === 'POST') {
    if (req.headers['content-type'] && !req.headers['content-type'].startsWith('text/plain')) { res.writeHead(405, cors); return res.end(); }
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      const t = 't' + (++n); store[t] = JSON.stringify(env.post(b));
      setTimeout(() => { res.writeHead(302, { ...cors, Location: '/echo?t=' + t }); res.end(); }, delay);
    });
    return;
  }
  if (u.pathname === '/echo') { res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return res.end(store[u.searchParams.get('t')] || '{}'); }
  if (u.pathname === '/__sheet') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(env.sheets[1]._data)); }
  res.writeHead(404); res.end();
}).listen(8099, () => console.log('gas tiruan di 8099'));
