// How far down (in the field's 3 px units) a battle picture is nudged so the Pokémon stands on its platform.
// Gen 3 pictures use Emerald's own table. Gen 4 pictures use the empty rows under the art in their 80 px frame
// (shown at the same size as a 64 px one, so one row is 0.8 units); fliers keep Emerald's height where it has one.
import coords from "./emerald-battle-coordinates.json" with { type: "json" };
import bounds from "./sprite-bounds.json" with { type: "json" };

export function standOffset(key, id, back) {
  const lift = back ? 0 : coords.elevation[id] ?? 0;
  if (!String(key).startsWith("gen4")) return (back ? coords.back[id] : coords.front[id] - lift) || 0;
  // The picture's own box: a female picture (<id>female) can differ a little from the male one.
  const own = String(key).split("/")[1] || id;
  const box = bounds[`${back ? "4b" : "4n"}:${own}`] || bounds[`${back ? "4b" : "4n"}:${id}`];
  if (!box) return 0;
  return Math.round((88 - box[3]) * 0.8) - lift;
}
