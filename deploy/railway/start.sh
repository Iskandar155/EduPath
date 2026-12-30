#!/bin/sh
set -eu
umask 077
data=/var/lib/edupath
test "${EDUPATH_RAILWAY_DEMO:-}" = true
test "${RAILWAY_VOLUME_MOUNT_PATH:-}" = "$data"
grep -q " $data " /proc/self/mountinfo
test "$(readlink /app/server/uploads)" = "$data/uploads"
test -r "$EDUPATH_REPORT_FONT"
test -r "$EDUPATH_REPORT_BOLD_FONT"
install -d -m 0700 -o node -g node "$data/uploads" "$data/ai"
gosu node test -w "$data/uploads"
# Initialize once, only on explicit request with inference disabled.
# Never recreate a missing ledger on an ordinary restart.
if [ "${EDUPATH_INITIALIZE_LEDGER:-false}" = true ]; then
  test "${DEEPSEEK_DEMO_ENABLED:-}" = false
  if [ ! -e "$data/ai/spend.log" ]; then
    gosu node sh -c 'set -C; echo edupath-ai-cents-v1 > /var/lib/edupath/ai/spend.log'
  fi
fi
gosu node test -w "$data/ai/spend.log"
exec gosu node node scripts/start-production.mjs
