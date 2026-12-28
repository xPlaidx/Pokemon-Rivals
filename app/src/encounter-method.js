const KEY = "rivals.encounterMethods";
export function readEncounterMethods(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, method]) => typeof method === "string"));
  } catch { return {}; }
}
export function writeEncounterMethods(storage, methods) {
  try { storage.setItem(KEY, JSON.stringify(methods)); } catch {}
}
export function selectedEncounterMethod(methods, areaId, available) {
  return available.includes(methods[areaId]) ? methods[areaId] : available[0];
}
