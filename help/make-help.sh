#!/usr/bin/env bash
# make-help.sh: the ek-ungli guide as a designed PDF, ek-ungli-help.pdf, from help.md, the same text the page's Help menu shows.
# The pictures are taken first from the built page with a demo model open (shots.mjs, headless Chrome) and a sheet of every block's
# drawing (from ../app/drawings.py); pandoc turns the Markdown into Typst, and Typst sets it on ek-ungli's own page (ek-ungli.typ)
# with the fonts in fonts/, so the PDF looks the same on any machine. Needs pandoc, typst, python3, Chrome and a Node with WebSocket.
set -euo pipefail
cd "$(dirname "$0")"
VERSION=$(cat ../app/VERSION)
NODE=$(command -v /opt/homebrew/bin/node || command -v node)
(cd ../app && python3 build.py > /dev/null)
mkdir -p img build
python3 - <<'PY'
import sys; sys.path.insert(0, "../app")
from drawings import DRAWINGS, svg
cells = "".join(f'<figure><div class="d">{svg(v)}</div><figcaption><b>{n}</b><span>{t}</span></figcaption></figure>' for (t, n), v in DRAWINGS.items())
css = ("@font-face{font-family:Kalam;font-weight:700;src:url(../../app/fonts/kalam-700.woff2)}@font-face{font-family:Hind;src:url(../../app/fonts/hind-400.woff2)}"
       "body{margin:0;background:#f5f4ee}main{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 12px;padding:18px;width:1164px}"
       "figure{margin:0}.d{background:#243230;border:6px solid #4a3b2c;border-radius:6px;padding:6px}svg{display:block;width:100%}"
       "figcaption{display:flex;justify-content:space-between;gap:6px;margin-top:4px;font:13px Hind,sans-serif;color:#56605c}figcaption b{font:700 15px Kalam,cursive;color:#1d2523}")
open("build/drawings.html", "w").write(f"<!doctype html><meta charset=utf-8><style>{css}</style><main>{cells}</main>")
PY
PORT=$(python3 -c "import socket; s=socket.socket(); s.bind(('127.0.0.1', 0)); print(s.getsockname()[1])")
(cd ../app/site && exec python3 -m http.server $PORT --bind 127.0.0.1 > /dev/null 2>&1) & SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 1
# the pictures are taken from the live page when SITE names it (so the share link in them carries the real address), else from the local build
"$NODE" shots.mjs "${SITE:-http://127.0.0.1:$PORT/}" "${DEMO:-../demo/class-notices-demo.json}" "file://$PWD/build/drawings.html" img
pandoc help.md --from markdown-smart --to typst --standalone --template ek-ungli.typ \
  -M title="How to use ek-ungli" -M subtitle="One narrow small model, keyed by you and trained in the page, from nothing: every part of the page, step by step." \
  -M date="$(date '+%-d %B %Y')" -M version="$VERSION" --output help.typ
typst compile --root .. --font-path fonts --ignore-system-fonts help.typ ek-ungli-help.pdf
rm help.typ
echo "ek-ungli-help.pdf: $(pdfinfo ek-ungli-help.pdf | awk '/^Pages/ {print $2}') pages, version $VERSION"
