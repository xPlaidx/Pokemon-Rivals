import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Liquid Glass off is the flat look. A var() whose name is never defined falls back to its literal, and a white
// literal turns a dark card into a white panel with light text (the Battle rewards card). Surfaces must use
// defined palette variables (--surface, --sheet, --well), never an undefined name with a white fallback.
const dir = new URL("../src/", import.meta.url);
const css = readdirSync(dir)
  .filter((f) => f.endsWith(".css"))
  .map((f) => [f, readFileSync(new URL(f, dir), "utf8")]);
const defined = new Set(css.flatMap(([, t]) => [...t.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1])));

// Set per element from script (a type colour), so they are defined at runtime.
const INLINE = new Set(["--chip"]);

test("no surface falls back to white through an undefined variable", () => {
  const bad = [];
  for (const [file, text] of css)
    for (const m of text.matchAll(/var\((--[a-z0-9-]+)\s*,\s*(#fff(?:fff)?|white)\s*\)/gi))
      if (!defined.has(m[1]) && !INLINE.has(m[1])) bad.push(`${file}: ${m[0]}`);
  assert.deepEqual(bad, []);
});
