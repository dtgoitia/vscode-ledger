#!/bin/sh
# A fake VS Code CLI. It appends its name and arguments to $FAKE_CODE_LOG, and
# copies the .vsix given to --install-extension into $FAKE_CODE_VSIX_DIR.
set -eu
echo "$(basename "$0") $*" >>"$FAKE_CODE_LOG"
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--install-extension" ] && [ "$#" -gt 1 ]; then
    cp "$2" "$FAKE_CODE_VSIX_DIR/$$.vsix"
  fi
  shift
done
