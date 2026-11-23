import { ITEMS } from "../shared/items.js";
const core = { balls: ["basic", "Poké Ball"], great: ["great", "Great Ball"], ultra: ["ultra", "Ultra Ball"], master: ["master", "Master Ball"], tickets: ["ticket", "Expedition Ticket"] };
const aliases = new Map();
for (const [id, name] of [...Object.values(core), ...Object.entries(ITEMS).map(([id, item]) => [id, item.name])]) {
  for (const label of [name, name + "s", name.replace(/y$/, "ies")]) aliases.set(label.toLowerCase(), { id, label: name, kind: "item" });
}
// New reports have authoritative reward objects; old finds are plain text.
export function safariReportRewards(given, texts = []) {
  const rows = [];
  const add = (row, amount) => {
    if (!(amount > 0)) return;
    const old = rows.find(r => r.kind === row.kind && r.id === row.id && r.label === row.label);
    if (old) old.amount += amount;
    else rows.push({ ...row, amount });
  };
  if (given && Object.keys(given).length) {
    for (const [key, [id, label]] of Object.entries(core)) add({ id, label, kind: "item" }, given[key]);
    for (const [id, amount] of Object.entries(given.items || {})) add({ id, label: ITEMS[id]?.name || id, kind: "item" }, amount);
    add({ kind: "research", label: "Research points" }, given.research);
    add({ kind: "money", label: "Pokédollars" }, given.money);
    if (given.egg) add({ kind: "egg", label: `${String(given.egg)[0].toUpperCase()}${String(given.egg).slice(1)} egg` }, 1);
  } else for (const text of texts) for (const part of String(text).split(/,\s+/)) {
    const m = /^(\d[\d,]*)\s+(.+)$/.exec(part.trim());
    const name = m?.[2].toLowerCase();
    const row = aliases.get(name) || (name === "research points" ? { kind: "research", label: "Research points" } : null);
    if (m && row) add(row, Number(m[1].replace(/,/g, "")));
    else rows.push({ kind: "other", label: part.trim(), amount: null });
  }
  return rows;
}
