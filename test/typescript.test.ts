// Tests of T-0001 (write the extension in TypeScript).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

test("T-0001-1: the repository has no JavaScript files", () => {
  const files = execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "*.js",
      "*.cjs",
      "*.mjs",
    ],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter((file) => file !== "" && fs.existsSync(path.join(root, file)));
  assert.deepEqual(files, [], "no hand-written .js, .cjs or .mjs files");
});

test("T-0001-5: the manifest tests are TypeScript", () => {
  assert.ok(
    fs.existsSync(path.join(root, "test", "manifest.test.ts")),
    "test/manifest.test.ts exists",
  );
  assert.ok(
    !fs.existsSync(path.join(root, "test", "manifest.test.js")),
    "test/manifest.test.js is gone",
  );
});

interface PackageJson {
  scripts?: Record<string, string>;
}

function readJson<T>(...segments: string[]): T {
  return JSON.parse(fs.readFileSync(path.join(root, ...segments), "utf8")) as T;
}

test("T-0001-2: the TypeScript configuration enables strict mode", () => {
  const tsconfig = readJson<{ compilerOptions?: { strict?: boolean } }>(
    "tsconfig.json",
  );
  assert.equal(tsconfig.compilerOptions?.strict, true);
});

test("T-0001-3: npm test runs the type check before the tests", () => {
  const script = readJson<PackageJson>("package.json").scripts?.["test"] ?? "";
  assert.match(script, /^npm run typecheck && node --test\b/);
  assert.equal(
    readJson<PackageJson>("package.json").scripts?.["typecheck"],
    "tsc -p tsconfig.json",
  );
});

test("T-0001-3: the type check fails on a type error", () => {
  const tsc = path.join(root, "node_modules", ".bin", "tsc");
  const result = spawnSync(
    tsc,
    ["-p", path.join("test", "fixtures", "type-error")],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(result.error, undefined, "tsc runs");
  assert.notEqual(result.status, 0, "tsc exits non-zero");
  assert.match(result.stdout, /TS2322/, "it reports the type error");
});
