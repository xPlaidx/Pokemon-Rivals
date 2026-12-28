// Snowpoint's visitor rotates within a single event season; its announcement
// and reward still use the unchanged season key.
export const eventRowKey = ({id, region, areaId, seasonKey}, day) => seasonKey
  ? JSON.stringify(id === "snowpoint-lights" ? ["season-day",seasonKey,day] : ["season",seasonKey])
  : JSON.stringify(["daily",id,region,areaId,day]);

export const readHiddenWorldEvents = (raw) => {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? [...new Set(value.filter(x => typeof x === "string"))].slice(0,64) : [];
  } catch { return []; }
};

export function swipeIntent(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return "pending";
  return -dx > Math.abs(dy) * 1.35 ? "swipe" : "ignore";
}
export function swipeOutcome(distance, width) {
  if (distance >= Math.max(96, width * .34)) return "dismiss";
  return distance >= 42 ? "reveal" : "close";
}
