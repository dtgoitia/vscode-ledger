// Tests of T-0004 (ignore node_modules whether it is a directory or a symlink).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.
// Each test works in a fresh git repository holding a copy of .gitignore.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

function withRepository(body: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: dir });
    fs.copyFileSync(
      path.join(root, ".gitignore"),
      path.join(dir, ".gitignore"),
    );
    body(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function assertIgnored(dir: string): void {
  const status = execFileSync(
    "git",
    ["status", "--porcelain", "--untracked-files=all"],
    { cwd: dir, encoding: "utf8" },
  );
  assert.deepEqual(
    status.split("\n").filter((line) => line !== ""),
    ["?? .gitignore"],
    "git status lists nothing but .gitignore",
  );
  const checkIgnore = spawnSync("git", ["check-ignore", "-q", "node_modules"], {
    cwd: dir,
  });
  assert.equal(checkIgnore.status, 0, "git check-ignore matches node_modules");
}

test("T-0004-1: a dangling node_modules symlink is ignored", () => {
  withRepository((dir) => {
    fs.symlinkSync(
      path.join(dir, "does-not-exist"),
      path.join(dir, "node_modules"),
    );
    assertIgnored(dir);
  });
});

test("T-0004-1: a node_modules symlink to a directory is ignored", () => {
  withRepository((dir) => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), "node-modules-"));
    try {
      fs.writeFileSync(path.join(target, "package.json"), "{}\n");
      fs.symlinkSync(target, path.join(dir, "node_modules"));
      assertIgnored(dir);
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  });
});

test("T-0004-2: a node_modules directory is still ignored", () => {
  withRepository((dir) => {
    fs.mkdirSync(path.join(dir, "node_modules"));
    fs.writeFileSync(path.join(dir, "node_modules", "package.json"), "{}\n");
    assertIgnored(dir);
  });
});
