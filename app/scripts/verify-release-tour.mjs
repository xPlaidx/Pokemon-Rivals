import { readFileSync } from "node:fs";
import { getReleaseTour } from "../src/release-tour-data.js";
import { changelog } from "../src/changelog.js";

export function verifyReleaseTour(version) {
  const fail = problem => { throw new Error(`Release ${version}: ${problem}. Add app captures using a synthetic save before building.`); };
  if (!changelog.some(entry => entry.version === version && entry.items.length > 0))
    fail("missing What's New patch notes");
  const steps = getReleaseTour(version);
  if (!steps?.length) fail("missing illustrated What's New walkthrough");
  const [major, minor, patch] = version.split(".").map(Number);
  // Starting with these reviewed releases, missing anchors are a release blocker.
  // Older tours can still be replayed without invented boxes.
  const requiresHighlights = major > 5 || (major === 5 && (minor > 5 || (minor === 5 && patch >= 5)));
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
    if (requiresHighlights && !step.highlight) fail(`missing calibrated highlight for ${step.image}`);
    if (step.highlight) {
      const {width, height, rect, rects, crop} = step.highlight;
      const rings = rects ?? (rect ? [rect] : []);
      if (width !== data.readUInt32BE(16) || height !== data.readUInt32BE(20) ||
          !Array.isArray(rings) || rings.length === 0 || rings.some(r =>
            !Array.isArray(r) || r.length !== 4 || !r.every(Number.isFinite) ||
            !(0 <= r[0] && r[0] < r[2] && r[2] <= width && 0 <= r[1] && r[1] < r[3] && r[3] <= height)))
        fail(`invalid walkthrough highlight for ${step.image}`);
      if (crop && (!Array.isArray(crop) || crop.length !== 2 || !crop.every(Number.isFinite) ||
          crop[0] < 0 || crop[1] > height || crop[0] >= crop[1] || rings.some(r => r[1] < crop[0] || r[3] > crop[1])))
        fail(`invalid walkthrough highlight crop for ${step.image}`);
    }

  }
}
