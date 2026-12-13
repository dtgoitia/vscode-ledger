#!/bin/sh
# A fake ledger that appends its PID to $FAKE_LEDGER_PIDS, then sleeps for
# $FAKE_LEDGER_SECONDS (600 by default) and exits 0 without output.
if [ -n "${FAKE_LEDGER_PIDS:-}" ]; then echo "$$" >>"$FAKE_LEDGER_PIDS"; fi
exec sleep "${FAKE_LEDGER_SECONDS:-600}"
