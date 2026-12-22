#!/bin/sh
# Runs every automated check and prints one line per suite: name and exit code.
# Usage: CHROME=/path/to/chromium [CHROME_NO_SANDBOX=1] sh tests/run-all.sh
# Logs go to ${LOGS:-/tmp}/t-<name>.log. Exits 1 if any suite failed.
# Not in the list on purpose: shots.cjs (screenshots) and perf-089.cjs (timings), both run by hand.
cd "$(dirname "$0")/.." || exit 1
L="${LOGS:-/tmp}"
run(){ n=$1; shift; "$@" > "$L/t-$n.log" 2>&1; echo $? > "$L/t-$n.code"; }
# The suites do not share anything, so the small ones run side by side. mobile-smoke already runs its own parts in parallel.
SMALL="game-regressions upgrade-vm path-085 riddle-086 feel-087 upgrade-smoke bridge-smoke a11y-089"
for t in $SMALL; do run $t node tests/$t.cjs & done
wait
run mobile-smoke node tests/mobile-smoke.cjs
ALL="$SMALL mobile-smoke"
# Plain-Java checks, when a JDK is on the path.
if command -v javac >/dev/null 2>&1; then run smart-time sh tests/smart-time.sh; ALL="$ALL smart-time"; fi
fail=0
for t in $ALL; do code=$(cat "$L/t-$t.code"); rm -f "$L/t-$t.code"; echo "$t $code"; [ "$code" -eq 0 ] || fail=1; done
exit $fail
