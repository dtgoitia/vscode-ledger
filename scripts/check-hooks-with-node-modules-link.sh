#!/bin/sh
# T-0004-3: the hook checks pass in a working tree that has a node_modules
# symlink, which git must ignore so the checks don't copy it.
#
# Runs both hook check scripts from a committed copy of the repository that
# holds a node_modules symlink to an existing (empty) directory, so the real
# working tree is untouched. The link must not dangle: the check scripts only
# copy paths that exist, so a dangling link would never reach their sandbox.
set -eu

root=$(git rev-parse --show-toplevel)
tmp=$(mktemp -d)
target=$(mktemp -d)
trap 'rm -rf "$tmp" "$target"' EXIT

# Copy the tracked and untracked-but-not-ignored files, as they are on disk.
cd "$root"
git ls-files -z --cached --others --exclude-standard |
  xargs -0 sh -c 'for f; do if [ -e "$f" ]; then printf "%s\0" "$f"; fi; done' sh |
  tar --null -T - -cf - | tar -xf - -C "$tmp"
git -C "$tmp" init -q
git -C "$tmp" add -A
git -C "$tmp" -c user.name=check -c user.email=check@localhost \
  commit -q --no-verify -m "copy"

ln -s "$target" "$tmp/node_modules"

cd "$tmp"
if ! sh scripts/check-hook-rejects-type-error.sh ||
  ! sh scripts/check-hook-resolves-locked-packages.sh; then
  echo "FAIL: the hook checks fail with a node_modules symlink" >&2
  exit 1
fi
echo "OK: the hook checks pass with a node_modules symlink"
