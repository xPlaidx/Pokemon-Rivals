// Unown's 28 forms. A Pokémon keeps its form as a number (0 = A ... 25 = Z, 26 = !, 27 = ?) in `form`, next to its other
// saved traits. Only Unown has forms so far; every other species ignores the field. A missing form reads as A, which is
// how Unown saved before forms existed are migrated.
export const UNOWN_FORMS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Exclamation", "Question"];
export const UNOWN_LABELS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "!", "?"];
export const hasForms = (species) => species === "Unown";
export const formCount = (species) => (hasForms(species) ? UNOWN_FORMS.length : 1);
export const validForm = (form) => Number.isInteger(form) && form >= 0 && form < UNOWN_FORMS.length;
export const randomForm = (species, randomInt) => (hasForms(species) ? randomInt(UNOWN_FORMS.length) : undefined);
// The form to use for a record: its own when it has a valid one, A otherwise (undefined for species without forms).
export const formOf = (species, form) => (hasForms(species) ? (validForm(form) ? form : 0) : undefined);
// The name the battle simulator and the sprite folders know the form by: "Unown", "Unown-B" ... "Unown-Question".
// A name that already carries its form is returned unchanged.
export const formSpecies = (species, form) =>
  hasForms(species) && formOf(species, form) > 0 ? `Unown-${UNOWN_FORMS[form]}` : species;
// The other way round: the base species and form number for a simulator or sprite name.
export function splitForm(name) {
  const m = /^Unown-(.+)$/.exec(String(name || ""));
  const form = m ? UNOWN_FORMS.indexOf(m[1]) : -1;
  return form > 0 ? { species: "Unown", form } : { species: name, form: formOf(name, undefined) };
}
// "B", "!", "?": what the screen shows after the name. Empty for species without forms.
export const formLabel = (species, form) => (hasForms(species) ? UNOWN_LABELS[formOf(species, form)] : "");
// A species name with its form for display: "Unown (B)".
export const speciesWithForm = (species, form) => (hasForms(species) ? `${species} (${formLabel(species, form)})` : species);
