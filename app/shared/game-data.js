import catalog from "./data/gen3.json" with { type: "json" };
export { catalog };
// How a species name reads on screen: "Nidoran-M" becomes "Nidoran♂" (or plain "Nidoran" next to a gender icon).
export const speciesLabel = (name, plain = false) =>
  typeof name === "string" ? name.replace(/-([MF])$/, (_, g) => (plain ? "" : g === "M" ? "♂" : "♀")) : name;
export function speciesData(name) {
  const id = name
    .toLowerCase()
    .replace("♀", "f")
    .replace("♂", "m")
    .replace(/[^a-z0-9]/g, "");
  return catalog.pokemon[id];
}
export function evolutionCondition(e) {
  if (e.method === "level") return `Level ${e.parameter}`;
  if (e.method === "item") return e.parameter.replaceAll("_", " ");
  if (e.method === "trade_item")
    return `Trade holding ${e.parameter.replaceAll("_", " ")}`;
  if (e.method === "trade") return e.inRoster ? "Linking Cord" : "Trade";
  if (e.method === "friendship") return "High friendship";
  if (e.method === "friendship_day") return "High friendship during daytime";
  if (e.method === "friendship_night") return "High friendship at night";
  return e.method.replaceAll("_", " ");
}
