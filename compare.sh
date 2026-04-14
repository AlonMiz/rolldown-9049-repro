#!/bin/bash
# Compare chunk counts between rolldown versions to demonstrate #9049 regression
set -e

count() {
  find dist -name '*.js' 2>/dev/null | wc -l | tr -d ' '
}

clean() {
  [ -d dist ] && find dist -type f -delete 2>/dev/null && find dist -type d -empty -delete 2>/dev/null
  true
}

echo "=== rolldown@1.0.0-rc.4 (before #8371) ==="
npm install rolldown@1.0.0-rc.4 --no-save 2>&1 | tail -1
clean
node build.mjs
RC4=$(count)

echo ""
echo "=== rolldown@1.0.0-rc.5 (after #8371) ==="
npm install rolldown@1.0.0-rc.5 --no-save 2>&1 | tail -1
clean
node build.mjs
RC5=$(count)

echo ""
echo "=== rolldown@latest ==="
npm install rolldown@latest --no-save 2>&1 | tail -1
clean
node build.mjs
LATEST=$(count)

echo ""
echo "=== Results ==="
echo "rc.4 (before #8371): $RC4 chunks"
echo "rc.5 (after #8371):  $RC5 chunks  (+$(( RC5 - RC4 )) regression)"
echo "latest:              $LATEST chunks  (+$(( LATEST - RC4 )) regression)"
