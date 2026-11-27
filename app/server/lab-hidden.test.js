import { test } from "node:test";
import assert from "node:assert/strict";
import { readHidden, setHidden } from "../src/lab-hidden.js";

test("a hidden Oak project stays hidden until shown again, and bad saved text is ignored", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  assert.deepEqual(readHidden(storage), []);
  setHidden("tm1", true, storage);
  setHidden("tm1", true, storage);
  setHidden("stones", true, storage);
  assert.deepEqual(readHidden(storage), ["tm1", "stones"]);
  assert.deepEqual(setHidden("tm1", false, storage), ["stones"]);
  data.set("rivals.labHidden", "not json");
  assert.deepEqual(readHidden(storage), []);
});
