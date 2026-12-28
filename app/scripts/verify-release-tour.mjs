import { readFileSync } from "node:fs";
import { getReleaseTour } from "../src/release-tour-data.js";
import { changelog } from "../src/changelog.js";

export function verifyReleaseTour(version) {
  const fail = problem => { throw new Error(`Release ${version}: ${problem}. Add app captures using a synthetic save before building.`); };
  if (!changelog.some(entry => entry.version === version && entry.items.length > 0))
    fail("missing What's New patch notes");
  const steps = getReleaseTour(version);
  if (!steps?.length) fail("missing illustrated What's New walkthrough");
  const seen = new Set();
  for (const step of steps) {
    if (!step.id || seen.has(step.id) || !step.title?.trim() || !step.copy?.trim() || !step.alt?.trim() ||
      !/^\/whats-new\/[\d.]+\/[A-Za-z0-9_-]+\.png$/.test(step.image || ""))
      fail("invalid or duplicate walkthrough step");
    seen.add(step.id);
    let data;
    try { data = readFileSync(new URL(`../public${step.image}`, import.meta.url)); }
    catch { fail(`missing walkthrough capture ${step.image}`); }
    if (data.length < 33 || data.subarray(0,8).toString("hex") !== "89504e470d0a1a0a" ||
        data.subarray(12,16).toString() !== "IHDR" ||
        data.readUInt32BE(16) < 100 || data.readUInt32BE(20) < 100)
      fail(`invalid walkthrough capture ${step.image}`);
    if (step.highlight) {
      const {width, height, rect} = step.highlight;
      const [l, t, r, b] = Array.isArray(rect) ? rect : [];
      if (width !== data.readUInt32BE(16) || height !== data.readUInt32BE(20) ||
          rect?.length !== 4 || ![l,t,r,b].every(Number.isFinite) ||
          !(0 <= l && l < r && r <= width && 0 <= t && t < b && b <= height))
        fail(`invalid walkthrough highlight for ${step.image}`);
    }

  }
}
