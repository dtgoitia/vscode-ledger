#!/bin/sh
# T-0003-3, T-0003-4: the git hooks resolve any package package-lock.json locks,
# including one that ships its own types, with no change to the flake.
#
# Builds the flake's pre-commit check (the same hooks a commit runs) in the Nix
# sandbox (no network) on a copy of the repository (no working-tree
# node_modules), with a file that imports a locked, self-typed package that no
# other file imports yet: `typescript`, which ships its own .d.ts.
set -eu

root=$(git rev-parse --show-toplevel)
system=$(nix eval --impure --raw --expr builtins.currentSystem)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp" "$tmp.log"' EXIT

# Copy the tracked and untracked-but-not-ignored files, as they are on disk.
cd "$root"
git ls-files -z --cached --others --exclude-standard |
  xargs -0 sh -c 'for f; do if [ -e "$f" ]; then printf "%s\0" "$f"; fi; done' sh |
  tar --null -T - -cf - | tar -xf - -C "$tmp"

cat >"$tmp/probe.ts" <<'EOF'
import ts from "typescript";

export const version: string = ts.version;
EOF
git -C "$tmp" init -q
git -C "$tmp" add -A

if ! nix build --no-link "path:$tmp#checks.$system.pre-commit-check" >"$tmp.log" 2>&1; then
  cat "$tmp.log"
  echo "FAIL: the hooks don't resolve a locked self-typed package" >&2
  exit 1
fi
echo "OK: the hooks resolve a locked self-typed package"
