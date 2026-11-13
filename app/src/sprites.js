// Assets are bundled locally, including when copied into the Capacitor shell.
export function spriteId(species) {
  return species
    .toLowerCase()
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/[^a-z0-9]/g, "");
}
export function spriteVariant({ back = false, shiny = false } = {}) {
  return `gen3${back ? "-back" : ""}${shiny ? "-shiny" : ""}`;
}
export function spriteKey(species, options = {}) {
  return `${spriteVariant(options)}/${spriteId(species)}`;
}
export function spriteUrl(species, options = {}) {
  return `${import.meta.env.BASE_URL}sprites/${spriteKey(species, options)}.png`;
}
