// Tests of T-0003 (resolve npm packages in the Nix type-check hook).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.
// The Nix sandbox checks themselves are scripts/check-hook-*.sh: they need Nix.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const flake = fs.readFileSync(path.join(root, "flake.nix"), "utf8");

interface PackageJson {
  devDependencies?: Record<string, string>;
}

const devDependencies = Object.keys(
  (
    JSON.parse(
      fs.readFileSync(path.join(root, "package.json"), "utf8"),
    ) as PackageJson
  ).devDependencies ?? {},
);

function typecheckWrapper(): string {
  const match =
    /typecheck = pkgs\.writeShellApplication \{[\s\S]*?\n {8}\};/.exec(flake);
  assert.ok(match, "flake.nix defines the typecheck wrapper");
  return match[0];
}

test("T-0003-3: flake.nix names no npm package, so a locked one needs no flake change", () => {
  // `typescript` only appears through the `tsc` binary path, not by name.
  for (const name of devDependencies) {
    assert.ok(
      !flake.includes(name),
      `flake.nix does not name the npm package ${name}`,
    );
  }
});

test("T-0003-4: the typecheck wrapper runs the Nix-built tsc and type packages", () => {
  const wrapper = typecheckWrapper();
  assert.match(
    wrapper,
    /\$\{nodeModules\}\/node_modules\/\.bin\/tsc -p tsconfig\.json/,
  );
  assert.match(wrapper, /--typeRoots \$\{nodeModules\}\/node_modules\/@types/);
});

test("T-0003-4: node_modules is built from package.json and package-lock.json only", () => {
  const match =
    /nodeModules = pkgs\.importNpmLock\.buildNodeModules \{[\s\S]*?\n {8}\};/.exec(
      flake,
    );
  assert.ok(match, "nodeModules is built with importNpmLock.buildNodeModules");
  assert.match(
    match[0],
    /fileset\.unions \[\.\/package\.json \.\/package-lock\.json\]/,
  );
});
