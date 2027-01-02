#!/bin/sh
set -eu
umask 077
if [ "${EDUPATH_ROADMAP_WORKER:-}" = true ]; then
  if [ "${DEEPSEEK_STUDENT_ENABLED:-}" != true ] || [ "${EDUPATH_INITIALIZE_LEDGER:-}" = true ]; then
    echo 'Invalid worker configuration: require DEEPSEEK_STUDENT_ENABLED=true and EDUPATH_INITIALIZE_LEDGER=false on an existing volume.' >&2
    exit 1
  fi
fi
if [ "${EDUPATH_EXHIBITION:-}" = true ]; then
  export EDUPATH_RAILWAY_DEMO=false EDUPATH_RAILWAY_STUDENTS=true
fi
data=/var/lib/edupath
test "${EDUPATH_RAILWAY_DEMO:-}" = true || test "${EDUPATH_RAILWAY_STUDENTS:-}" = true
test "${RAILWAY_VOLUME_MOUNT_PATH:-}" = "$data"
grep -q " $data " /proc/self/mountinfo
test "$(readlink /app/server/uploads)" = "$data/uploads"
test -r "$EDUPATH_REPORT_FONT"
test -r "$EDUPATH_REPORT_BOLD_FONT"
install -d -m 0700 -o node -g node "$data/uploads" "$data/ai"
if [ "${EDUPATH_RAILWAY_STUDENTS:-}" = true ]; then
  install -d -m 0700 -o node -g node "$data/ai/consent"
fi
gosu node test -w "$data/uploads"
# Initialize once, only on explicit request with inference disabled.
# Never recreate a missing ledger on an ordinary restart.
if [ "${EDUPATH_INITIALIZE_LEDGER:-false}" = true ]; then
  test "${DEEPSEEK_DEMO_ENABLED:-}" = false
  test "${DEEPSEEK_STUDENT_ENABLED:-}" = false
  if [ ! -e "$data/ai/spend.log" ]; then
    gosu node sh -c 'set -C; echo edupath-ai-cents-v1 > /var/lib/edupath/ai/spend.log'
  fi
fi
gosu node test -w "$data/ai/spend.log"
exec gosu node node scripts/start-production.mjs
