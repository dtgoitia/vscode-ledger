// Tests of the extension's build (F-0003): `npm run build` bundles
// src/extension.ts into dist/extension.cjs, the manifest's `main`.
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

interface Manifest {
  main?: string;
  scripts?: Record<string, string>;
}

function readManifest(): Manifest {
  return JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  ) as Manifest;
}

/** `require` with the specifier `vscode` served by an empty stub. */
function requireWithVscodeStub(file: string): Record<string, unknown> {
  const loader = Module as unknown as {
    _load: (request: string, ...rest: unknown[]) => unknown;
  };
  const load = loader._load;
  loader._load = (request, ...rest) =>
    request === "vscode" ? {} : load(request, ...rest);
  try {
    return createRequire(import.meta.url)(file) as Record<string, unknown>;
  } finally {
    loader._load = load;
  }
}

test("F-0003-1: the build bundles the extension into the manifest's main", () => {
  const manifest = readManifest();
  assert.equal(manifest.scripts?.["vscode:prepublish"], "npm run build");
  execFileSync("npm", ["run", "--silent", "build"], { cwd: root });
  const main = path.join(root, manifest.main ?? "");
  assert.equal(main, path.join(root, "dist", "extension.cjs"));
  assert.ok(fs.existsSync(main), "the bundle exists");

  const bundle = requireWithVscodeStub(main);
  assert.equal(typeof bundle["activate"], "function");
  assert.equal(typeof bundle["deactivate"], "function");
});

test("F-0003-1: the package ships the bundle, not the sources", () => {
  const ignored = fs
    .readFileSync(path.join(root, ".vscodeignore"), "utf8")
    .split("\n")
    .map((line) => line.trim());
  assert.ok(ignored.includes("src/**"), "src/ is left out");
  assert.ok(
    !ignored.some((line) => line.startsWith("dist")),
    "dist/ is shipped",
  );
});
