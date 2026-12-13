#!/bin/sh
# A fake ledger that prints output the extension can't read, and fails.
echo "something went wrong, in no known format" >&2
exit 1
