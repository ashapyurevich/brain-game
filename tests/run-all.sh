#!/bin/sh
# Runs every automated check in order and prints one line per suite: name and exit code.
# Usage: CHROME=/path/to/chromium [CHROME_NO_SANDBOX=1] sh tests/run-all.sh
# Logs go to ${LOGS:-/tmp}/t-<name>.log. Exits 1 if any suite failed.
# Not in the list on purpose: shots.cjs (screenshots) and perf-089.cjs (timings), both run by hand.
cd "$(dirname "$0")/.." || exit 1
fail=0
for t in game-regressions upgrade-vm path-085 riddle-086 feel-087 mobile-smoke upgrade-smoke bridge-smoke a11y-089; do
  node tests/$t.cjs > "${LOGS:-/tmp}/t-$t.log" 2>&1
  code=$?
  echo "$t $code"
  [ $code -eq 0 ] || fail=1
done
# Plain-Java checks, when a JDK is on the path.
if command -v javac >/dev/null 2>&1; then
  sh tests/smart-time.sh > "${LOGS:-/tmp}/t-smart-time.log" 2>&1
  code=$?
  echo "smart-time $code"
  [ $code -eq 0 ] || fail=1
fi
exit $fail
