// Alternate forms. A Pokémon keeps its form as a number in `form`, next to its other saved traits, and every species
// numbers its own forms from 0 (the base form). A missing form reads as 0, which is how Pokémon saved before forms
// existed are migrated. Species without forms ignore the field.
//
//   Unown      28 letters (A-Z, ! and ?), rolled once for good.
//   Rotom      Normal, Heat, Wash, Frost, Fan, Mow: changed with an appliance in the Old Chateau (shared/form-change.js).
//   Giratina   Altered, Origin: Origin while it holds the Griseous Orb.
//   Shaymin    Land, Sky: Sky after the Gracidea, back to Land when frozen, at night or when stored in a box.
//   Arceus     Normal and 16 types: the type of the Plate it holds (Multitype).
//   Burmy      Plant, Sandy and Trash cloak: changes after battles, by where they were fought. Wormadam keeps it.
//   Wormadam   Plant, Sandy and Trash cloak, fixed when Burmy evolves.
//   Cherrim    Overcast, Sunshine: a battle-only form (Flower Gift in sun); never saved.
//   Shellos    West Sea, East Sea: set where it is found. Gastrodon keeps it.
// The names are the battle simulator's own, which is also how the sprite folders file each form.
export const UNOWN_FORMS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Exclamation", "Question"];
export const UNOWN_LABELS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "!", "?"];

export const ARCEUS_TYPES = ["Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel", "Fire", "Water", "Grass", "Electric", "Psychic", "Ice", "Dragon", "Dark"];
// The Plate that makes Arceus a type (Multitype), as the item ids shared/data/gen4-items.json uses them.
export const ARCEUS_PLATES = {
  fistplate: "Fighting", skyplate: "Flying", toxicplate: "Poison", earthplate: "Ground", stoneplate: "Rock", insectplate: "Bug",
  spookyplate: "Ghost", ironplate: "Steel", flameplate: "Fire", splashplate: "Water", meadowplate: "Grass", zapplate: "Electric",
  mindplate: "Psychic", icicleplate: "Ice", dracoplate: "Dragon", dreadplate: "Dark",
};
export const GRISEOUS_ORB = "griseousorb";

// species -> { names: simulator names by form number, labels: what the screen adds after the name, base: show the
// base form's label too, roll: how many forms a new Pokémon picks from at random (the rest are chosen by play) }
const named = (base, ...forms) => [base, ...forms.map((f) => `${base}-${f}`)];
const FORMS = {
  Unown: { names: named("Unown", ...UNOWN_FORMS.slice(1)), labels: UNOWN_LABELS, base: true, roll: 28 },
  Rotom: { names: named("Rotom", "Heat", "Wash", "Frost", "Fan", "Mow"), labels: ["Normal", "Heat", "Wash", "Frost", "Fan", "Mow"] },
  Giratina: { names: named("Giratina", "Origin"), labels: ["Altered", "Origin"] },
  Shaymin: { names: named("Shaymin", "Sky"), labels: ["Land", "Sky"] },
  Arceus: { names: named("Arceus", ...ARCEUS_TYPES.slice(1)), labels: ARCEUS_TYPES },
  Burmy: { names: named("Burmy", "Sandy", "Trash"), labels: ["Plant Cloak", "Sandy Cloak", "Trash Cloak"], base: true },
  Wormadam: { names: named("Wormadam", "Sandy", "Trash"), labels: ["Plant Cloak", "Sandy Cloak", "Trash Cloak"], base: true },
  Cherrim: { names: named("Cherrim", "Sunshine"), labels: ["Overcast", "Sunshine"] },
  Shellos: { names: named("Shellos", "East"), labels: ["West Sea", "East Sea"], base: true, roll: 2 },
  Gastrodon: { names: named("Gastrodon", "East"), labels: ["West Sea", "East Sea"], base: true, roll: 2 },
};
// Name -> { species, form } for every form's simulator name.
const BY_NAME = new Map(Object.entries(FORMS).flatMap(([species, f]) => f.names.map((name, form) => [name, { species, form }])));

export const hasForms = (species) => Object.hasOwn(FORMS, species);
export const formCount = (species) => (hasForms(species) ? FORMS[species].names.length : 1);
export const validForm = (species, form) => Number.isInteger(form) && form >= 0 && form < formCount(species);
// Species whose form a new Pokémon rolls at random (Unown's letter; Shellos and Gastrodon's sea when nothing else says).
export const rollsForm = (species) => !!FORMS[species]?.roll;
export const randomForm = (species, randomInt) => (hasForms(species) ? (FORMS[species].roll ? randomInt(FORMS[species].roll) : 0) : undefined);
// The form to use for a record: its own when it has a valid one, the base form otherwise (undefined for species without forms).
export const formOf = (species, form) => (hasForms(species) ? (validForm(species, form) ? form : 0) : undefined);
// The name the battle simulator and the sprite folders know the form by: "Unown-B", "Rotom-Heat", "Arceus-Fire"...
// A name that already carries its form is returned unchanged.
export const formSpecies = (species, form) => (hasForms(species) ? FORMS[species].names[formOf(species, form)] : species);
// The other way round: the base species and form number for a simulator or sprite name.
export function splitForm(name) {
  const found = BY_NAME.get(String(name || ""));
  return found && found.form > 0 ? { ...found } : { species: name, form: formOf(name, undefined) };
}
// "B", "Heat", "Sandy Cloak": what the screen shows after the name. Empty for the base form of a species whose base form
// needs no label (a Rotom that has no appliance), and for species without forms.
export function formLabel(species, form) {
  if (!hasForms(species)) return "";
  const f = formOf(species, form);
  return f > 0 || FORMS[species].base ? FORMS[species].labels[f] : "";
}
// A species name with its form for display: "Unown (B)", "Rotom (Heat)", plain "Rotom" for the base form.
export function speciesWithForm(species, form) {
  const label = formLabel(species, form);
  return label ? `${species} (${label})` : species;
}
// The types Arceus has in a form (Multitype); undefined for everything else, whose types come from its form's data.
export const formTypes = (species, form) => (species === "Arceus" ? [ARCEUS_TYPES[formOf(species, form)]] : undefined);

// Forms that follow the held item. Giratina is Origin while it holds the Griseous Orb; Arceus is the type of its Plate.
export function heldItemForm(species, item) {
  if (species === "Giratina") return item === GRISEOUS_ORB ? 1 : 0;
  if (species === "Arceus") {
    const type = ARCEUS_PLATES[item];
    return type ? ARCEUS_TYPES.indexOf(type) : 0;
  }
  return undefined;
}
// Brings a Pokémon's form in line with what it holds (after giving, taking or losing an item).
export function syncHeldForm(c) {
  const form = heldItemForm(c?.species, c?.heldItem);
  if (form !== undefined) c.form = form;
  return c;
}
// A form that exists only inside a battle (Cherrim's Sunshine) is never kept on the record.
export const BATTLE_ONLY = { Cherrim: 1 };
// Burmy's cloak and Shellos' sea are fixed by where they were; Rotom, Shaymin and the item forms by what the player does.
export const FORM_SOURCES = { Unown: "random", Rotom: "appliance", Giratina: "item", Shaymin: "gracidea", Arceus: "item", Burmy: "terrain", Wormadam: "evolution", Cherrim: "weather", Shellos: "place", Gastrodon: "place" };

// The Old Chateau's five appliances. Changing form swaps the form's own move for Thunder Shock, as Platinum does.
export const ROTOM_MOVES = [null, "overheat", "hydropump", "blizzard", "airslash", "leafstorm"];

// Shellos and Gastrodon: the East Sea is where Platinum's own encounter tables set it (rate_form flags in
// res/field/maps/<map>/encounters.json): Pastoria City, Route 212 (south), Route 213 and Route 224.
export const EAST_SEA_MAPS = ["MAP_SINNOH_PASTORIA_CITY", "MAP_SINNOH_ROUTE_212_SOUTH", "MAP_SINNOH_ROUTE_213", "MAP_SINNOH_ROUTE_224"];
export const seaFormFor = (map) => (EAST_SEA_MAPS.includes(map) ? 1 : 0);
// A wild Pokémon found on `map` takes that place's form (Shellos' and Gastrodon's sea); anything else is left as it is.
export function setPlaceForm(mon, map) {
  if (FORM_SOURCES[mon?.species] === "place" && map) mon.form = seaFormFor(map);
  return mon;
}
// Burmy's cloak by where the battle was fought (BattleSystem_SetBurmyForm): grass and other open ground keep the Plant
// Cloak, caves, rock and sand make it Sandy, buildings and cities make it Trash. `terrain` is the battle's own background
// (battleEnvironment's `terrain`). Platinum reads the terrain of the tile the player stands on; Rivals has no tiles, so
// wild battles count as tall grass on open ground (Plant) and trainer battles as plain ground (Sandy). A guess.
const TRASH_TERRAIN = new Set(["city", "indoors", "indoors-2", "indoors-3", "building"]);
const SAND_TERRAIN = new Set(["cave", "cave-2", "cave-3", "rock", "sand", "distortion"]);
export function cloakFor(terrain, kind = "wild") {
  if (TRASH_TERRAIN.has(terrain)) return 2;
  if (SAND_TERRAIN.has(terrain)) return 1;
  if (terrain === "water" || terrain === "underwater") return 0;
  return kind === "trainer" ? 1 : 0;
}
