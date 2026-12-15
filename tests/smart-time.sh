#!/bin/sh
# 0.9.0 · Plain-Java test of the reminder time (no Android needed).
set -e
cd "$(dirname "$0")/.."
out=$(mktemp -d)
javac -d "$out" app/src/main/java/dev/ashap/braingame/SmartTime.java tests/java/SmartTimeTest.java
java -cp "$out" dev.ashap.braingame.SmartTimeTest
rm -rf "$out"
