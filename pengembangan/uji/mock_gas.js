// Tiruan layanan Google Apps Script secukupnya untuk menjalankan Code.gs asli di Node.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');

function makeSheet(name, rows) {
  const data = rows.map(r => r.slice());
  const fmt = {};
  const width = () => data.reduce((m, r) => Math.max(m, r.length), 0);
  const sh = {
    _data: data, _fmt: fmt, getName: () => name,
    getLastRow: () => { for (let i = data.length - 1; i >= 0; i--) if (data[i].some(x => x !== '' && x != null)) return i + 1; return 0; },
    getDataRange: () => sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), Math.max(width(), 1)),
    getRange: (r, c, nr = 1, nc = 1) => {
      const rng = {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (data[r - 1 + i] || [])[c - 1 + j]; return v == null ? '' : v; })),
        getDisplayValues: () => rng.getValues().map(row => row.map(v => v instanceof Date ? v.toISOString() : String(v))),
        setValues: vals => {
          if (vals.length !== nr || vals.some(v => v.length !== nc)) throw new Error('ukuran setValues tidak cocok');
          vals.forEach((row, i) => row.forEach((v, j) => {
            const R = r - 1 + i, C = c - 1 + j; while (data.length <= R) data.push([]);
            const f = fmt[R + ':' + C];
            let val = v;
            if (typeof v === 'string' && v.startsWith("'")) val = v.slice(1);            // tanda kutip penanda teks
            else if (typeof v === 'string' && /^=/.test(v)) val = '#FORMULA:' + v;    // tandai kalau rumus lolos
            else if (typeof v === 'string' && f !== '@' && /^\d{4}-\d{2}-\d{2}$/.test(v)) val = new Date(v + 'T00:00:00Z'); // Sheets mengubah teks tanggal
            data[R][C] = val;
          }));
          return rng;
        },
        setNumberFormat: f => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) fmt[(r - 1 + i) + ':' + (c - 1 + j)] = f; return rng; },
        setFontWeight: () => rng
      };
      return rng;
    },
    deleteRow: n => { data.splice(n - 1, 1); },
    setFrozenRows: () => {}
  };
  return sh;
}

function makeEnv(sheet1Rows, opts = {}) {
  const sheets = [makeSheet('Sheet1', sheet1Rows)];
  const props = {}, cache = {};
  const alerts = [];
  const ss = {
    getId: () => 'SHEET-ID-1', getSheetByName: n => sheets.find(s => s.getName() === n) || null, getSheets: () => sheets,
    insertSheet: n => { const s = makeSheet(n, []); sheets.push(s); return s; }
  };
  const ui = {
    ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', CANCEL: 'CANCEL' },
    alert: (...a) => { alerts.push(a.filter(x => typeof x === 'string').join(' | ')); },
    prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => env.nextPrompt || '' }),
    createMenu: () => { const m = { addItem: () => m, addToUi: () => m }; return m; }
  };
  const env = {
    sheets, props, cache, alerts, nextPrompt: '', fetched: [],
    SpreadsheetApp: { getActiveSpreadsheet: () => (opts.noActive ? null : ss), openById: id => { if (id !== 'SHEET-ID-1') throw new Error('id'); return ss; }, getUi: () => ui },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { if (v.length > 100000) throw new Error('besar'); cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      getUuid: () => crypto.randomUUID(), sleep: () => {},
      formatDate: (d, tz, f) => d.toISOString().slice(0, 10)
    },
    Session: { getScriptTimeZone: () => 'Asia/Pontianak' },
    UrlFetchApp: { fetch: url => { env.fetched.push(url); const r = (opts.books || (() => ({ code: 200, body: { totalItems: 0 } })))(url); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => ({ _text: s }) }) },
    console
  };
  const ctx = vm.createContext(env);
  vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', '..', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  env.get = (q = {}) => JSON.parse(ctx.doGet({ parameter: q })._text);
  env.post = body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } })._text);
  env.ctx = ctx;
  return env;
}
module.exports = { makeEnv };
