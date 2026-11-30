import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skip = new Set(["node_modules", "dist", ".git", "work", "screenshots", "test-results", "playwright-report", "data"]);
const duplicate = /^.+ \d+(\.[^. ]+)?$/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    if (duplicate.test(entry.name)) out.push(relative(root, join(dir, entry.name)));
    else if (entry.isDirectory()) walk(join(dir, entry.name), out);
  }
  return out;
}

test("no Finder-style duplicate files such as 'name 2.js' exist in the app", () => {
  assert.deepEqual(walk(root), []);
});
