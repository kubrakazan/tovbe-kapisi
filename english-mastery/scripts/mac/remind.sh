#!/bin/bash
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PORT="${PORT:-8787}"
osascript -e 'display notification "Günlük İngilizce dersin hazır." with title "English Mastery" sound name "Glass"'
if curl -fsS "http://localhost:$PORT/api/status" >/dev/null 2>&1; then open "http://localhost:$PORT"; else open "$ROOT/scripts/mac/start.command"; fi
