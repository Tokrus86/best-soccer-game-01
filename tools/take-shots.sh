#!/usr/bin/env bash
# Take the four entry screenshots from the game's own code, with Chrome
# headless (Chrome for Testing 127 from the puppeteer cache). Each shot loads
# game/index.html with a ?shot= preset and a virtual-time budget, so the
# capture is a real render of the running game — never an edited image.
# Usage: ./tools/take-shots.sh  (serves game/ on :8080 while it runs)
set -euo pipefail
cd "$(dirname "$0")/.."

CHROME="$HOME/.cache/puppeteer/chrome/linux-127.0.6533.88/chrome-linux64/chrome"
PORT=8080
TMPDIR_SHOTS="$(mktemp -d)"

node serve.ts --port "$PORT" >"$TMPDIR_SHOTS/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true; rm -rf "$TMPDIR_SHOTS"' EXIT
sleep 1

# name | query | virtual-time budget (ms)
SHOTS=(
  "1-start.jpg|?shot=start&seed=1|1500"
  "2-play.jpg|?shot=play&seed=1|3500"
  "3-goal.jpg|?shot=goal&seed=1|900"
  "4-end.jpg|?shot=end&seed=1|1500"
)

for spec in "${SHOTS[@]}"; do
  IFS='|' read -r name query budget <<<"$spec"
  echo "shot: $name ($query, budget ${budget}ms)"
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,720 --virtual-time-budget="$budget" \
    --screenshot="$TMPDIR_SHOTS/$name" \
    "http://127.0.0.1:$PORT/$query" 2>"$TMPDIR_SHOTS/chrome-$name.log"
  python3 tools/convert-shot.py "$TMPDIR_SHOTS/$name" "screenshots/$name"
done

echo "--- sizes ---"
ls -l screenshots/
