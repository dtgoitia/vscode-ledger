#!/bin/sh
# T-0001-4: the git hooks reject a commit that introduces a type error.
#
# Builds the flake's pre-commit check (the same hooks a commit runs) on a copy
# of the repository: it must pass as is, and fail once a type error is added.
set -eu

root=$(git rev-parse --show-toplevel)
system=$(nix eval --impure --raw --expr builtins.currentSystem)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Copy the tracked and untracked-but-not-ignored files, as they are on disk.
cd "$root"
git ls-files -z --cached --others --exclude-standard |
  xargs -0 sh -c 'for f; do if [ -e "$f" ]; then printf "%s\0" "$f"; fi; done' sh |
  tar --null -T - -cf - | tar -xf - -C "$tmp"
git -C "$tmp" init -q
git -C "$tmp" add -A

check() {
  nix build --no-link "path:$tmp#checks.$system.pre-commit-check" 2>&1
}

if ! check >"$tmp.clean.log"; then
  cat "$tmp.clean.log"
  rm -f "$tmp.clean.log"
  echo "FAIL: the hooks reject the repository as it is" >&2
  exit 1
fi
rm -f "$tmp.clean.log"

printf 'export const count: number = "not a number";\n' >"$tmp/bad.ts"
git -C "$tmp" add bad.ts

if check >"$tmp.bad.log"; then
  rm -f "$tmp.bad.log"
  echo "FAIL: the hooks accept a type error" >&2
  exit 1
fi
grep -E 'TS2322' "$tmp.bad.log" || {
  cat "$tmp.bad.log"
  rm -f "$tmp.bad.log"
  echo "FAIL: the hooks failed, but not on the type error" >&2
  exit 1
}
rm -f "$tmp.bad.log"
echo "OK: the hooks reject a type error"
