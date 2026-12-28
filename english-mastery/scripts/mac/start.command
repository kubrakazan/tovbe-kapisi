#!/bin/bash
# Çift tıkla: gerekirse kurar, derler, sunucuyu başlatır ve tarayıcıda açar.
cd "$(dirname "$0")/../.." || exit 1
command -v node >/dev/null || { echo "Node.js 22+ gerekli: https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm ci
[ -f dist/index.html ] || npm run build
PORT="${PORT:-8787}"
(sleep 2 && open "http://localhost:$PORT") &
npm start
