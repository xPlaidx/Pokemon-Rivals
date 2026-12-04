// Owner CLI. Preview takes a JSON draft on stdin; Send takes only the confirmed draft ID.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const base = "https://edith.tailfa5a02.ts.net:10000";
const [action, id] = process.argv.slice(2);
if (!(action === "preview" && !id) && !(action === "send" && /^[a-f0-9-]{36}$/.test(id || ""))) {
  console.error("Use: node scripts/gift-desk.mjs preview < draft.json, or node scripts/gift-desk.mjs send CONFIRMED_PREVIEW_ID");
  process.exit(2);
}
const key = process.env.RIVALS_GIFT_DESK_CODE || execFileSync("security", ["find-generic-password", "-s", "Rivals Gift Desk", "-a", "rivals-gift-desk", "-w"], { encoding: "utf8" }).trim();
if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Gift Desk access code is not configured.");
const body = action === "preview" ? JSON.parse(readFileSync(0, "utf8")) : { id, confirm: true };
const response = await fetch(base + "/gift-desk/" + action, {
  method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(10_000),
});
const result = await response.json();
if (!response.ok) throw Error(result.error || "Gift Desk request failed.");
if (action === "preview" && body.audience && result.audience !== body.audience) {
  throw Error("Server did not honor the selected audience. Do not send this preview.");
}
if (action === "preview" && result.gift?.kind !== body.gift?.kind) {
  throw Error("Server did not honor the selected reward. Do not send this preview.");
}
if (action === "preview" && body.image && result.image?.data !== body.image.data) {
  throw Error("Server did not honor the gift image. Do not send this preview.");
}
const printable = result.image ? { ...result, image: { alt: result.image.alt, attached: true } } : result;
console.log(JSON.stringify(printable, null, 2));
