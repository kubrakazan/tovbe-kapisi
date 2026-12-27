#!/bin/bash
# macOS yerel hatırlatma: her gün seçilen saatte bildirim gösterir ve uygulamayı açar.
# Kullanım: bash scripts/mac/install-reminder.sh 21:00      Kaldırmak: ... --remove
set -euo pipefail
LABEL="local.english-mastery.reminder"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
[ "$(uname)" = "Darwin" ] || { echo "Bu betik yalnızca macOS içindir."; exit 1; }
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
if [ "${1:-}" = "--remove" ]; then rm -f "$PLIST"; echo "Hatırlatma kaldırıldı."; exit 0; fi
TIME="${1:-21:00}"
[[ "$TIME" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || { echo "Saat SS:DD biçiminde olmalı."; exit 1; }
H=$((10#${TIME%:*})); M=$((10#${TIME#*:}))
mkdir -p "$HOME/Library/LaunchAgents"
xml() { printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$(xml "$ROOT/scripts/mac/remind.sh")</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>$H</integer><key>Minute</key><integer>$M</integer></dict>
</dict></plist>
PL
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Her gün $TIME için hatırlatma kuruldu (Mac saatine göre)."
