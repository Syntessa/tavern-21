#!/usr/bin/env bash
# Renders the share image and app icons from og/*.html with headless Chromium.
#   web/app/scripts/og.sh
# Output goes to public/, which Vite copies into dist/.
set -euo pipefail
cd "$(dirname "$0")/.."

CHROME="${CHROME:-$(command -v chromium || command -v google-chrome || command -v chromium-browser)}"
[ -n "$CHROME" ] || { echo "Chromium or Chrome is required" >&2; exit 1; }

shot() { # shot <source.html> <out.png> <width> <height>
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --virtual-time-budget=4000 --window-size="$3,$4" \
    --screenshot="$PWD/$2" "file://$PWD/$1" >/dev/null 2>&1
  echo "wrote $2 ($3x$4)"
}

shot og/og.html public/og.png 1200 630
shot og/icon.html public/apple-touch-icon.png 180 180
shot og/icon.html public/icon-512.png 512 512
shot og/icon.html public/favicon-48.png 48 48
