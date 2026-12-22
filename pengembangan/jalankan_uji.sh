#!/usr/bin/env bash
# Build aplikasi lalu jalankan semua uji.
#   ./jalankan_uji.sh          uji Apps Script (Node) + uji browser (Playwright)
#   ./jalankan_uji.sh cepat    hanya uji Apps Script
# Butuh: python3, node. Uji browser butuh: pip install playwright && python3 -m playwright install chromium
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$D/.." && pwd)"

python3 "$D/build.py"

echo "== Uji Apps Script (Code.gs di folder utama repo) =="
for t in test_gas test_gas2 test_wish; do
  node "$D/uji/$t.js" > "/tmp/$t.log" && echo "lulus: $t" || { cat "/tmp/$t.log"; echo "GAGAL: $t"; exit 1; }
done
[ "${1:-}" = "cepat" ] && exit 0

echo "== Uji browser =="
SERVE="$D/uji/serve"; HASIL="$D/uji/hasil"
rm -rf "$SERVE"; mkdir -p "$SERVE" "$HASIL"
cp "$D/out/index.html" "$D/out/sw.js" "$D/out/manifest.webmanifest" "$SERVE/"
cp "$ROOT"/icon-*.png "$ROOT"/apple-touch-icon.png "$SERVE/"
echo "window.KOLEKSI_API = 'http://127.0.0.1:8099/exec';" > "$SERVE/config.js"

mulai_server() {
  (cd "$D/uji" && DELAY=150 node server.js > /tmp/gas_tiruan.log 2>&1 &)
  (cd "$SERVE" && python3 -m http.server 8080 --bind 127.0.0.1 > /tmp/web_uji.log 2>&1 &)
  sleep 1.5
}
henti_server() { pkill -f "node server.js" || true; pkill -f "http.server 8080" || true; sleep 0.5; }
trap henti_server EXIT

# Tiap uji browser memakai server tiruan yang baru, karena uji mengubah isi Sheet tiruan.
for t in e2e e2e_wish scan; do
  henti_server; mulai_server
  echo "-- $t"
  (cd "$HASIL" && python3 "$D/uji/$t.py") | tail -3
done
echo "Tangkapan layar uji ada di $HASIL"
