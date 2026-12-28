// Emerald's double-battle trainers (the Twins, Young Couples and the like) with the places they wait, from the pinned
// pokeemerald decomp, in the shape of Kanto's route trainers. Writes shared/data/hoenn-double-trainers.json.
// Each pair carries its Match Call rematch tiers (_2 and up) as `tiers`: the party it brings on the 2nd, 3rd... fight.
// Lea and Jed, on the S.S. Tidal, wait at Slateport's harbor.
// Usage: node scripts/build-hoenn-double-trainers.mjs   (run from the app folder)
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { speciesData } from "../shared/game-data.js";
import { NATURES, STAT_KEYS } from "../shared/individuals.js";
const source = "../../development/work/pokeemerald";
const revision = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (revision !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881") throw Error("Unexpected Emerald source revision");
const show = (path) => execFileSync("git", ["-C", source, "show", `HEAD:${path}`], { encoding: "utf8", maxBuffer: 1 << 28 });
const headers = show("src/data/trainers.h");
const partiesH = show("src/data/trainer_parties.h");
const names = new Map([...show("src/data/text/species_names.h").matchAll(/\[SPECIES_(\w+)\]\s*=\s*_\("([^"]*)"\)/g)].map((m) => [m[1], m[2]]));
const chars = new Map([...show("charmap.txt").matchAll(/^'([^']+)'\s*=\s*([\dA-F]{2})\s*$/gm)].map((m) => [m[1], parseInt(m[2], 16)]));
const textHash = (text) => [...text].reduce((sum, ch) => { if (!chars.has(ch)) throw Error("Unsupported source character " + ch); return sum + chars.get(ch); }, 0);
const blocks = new Map([...headers.matchAll(/\[TRAINER_(\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)].map((m) => [m[1], m[2]]));
const parties = new Map([...partiesH.matchAll(/static const struct \w+ (sParty_\w+)\[\] = \{([\s\S]*?)\n\};/g)].map((m) => [m[1], m[2]]));
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const title = (s) => s.toLowerCase().replace(/(^|[ '\-.&])([a-z])/g, (_, a, b) => a + b.toUpperCase());
// Where each pair waits (the decomp's map scripts), as the game's area ids.
const PLACES = {
  AMY_AND_LIV_1: "hoenn-route-103", GINA_AND_MIA_1: "hoenn-route-104", LISA_AND_RAY: "hoenn-route-107", MEL_AND_PAUL: "hoenn-route-109",
  TORI_AND_TIA: "hoenn-route-113", TYRA_AND_IVY: "hoenn-route-114", ANNA_AND_MEG_1: "hoenn-route-117", KATE_AND_JOY: "hoenn-route-121",
  MIU_AND_YUKI: "hoenn-route-123", GABBY_AND_TY_1: "hoenn-route-111", LILA_AND_ROY_1: "hoenn-route-124", KIM_AND_IRIS: "hoenn-route-125", RELI_AND_IAN: "hoenn-route-131",
  DEZ_AND_LUKE: "hoenn-mt-pyre", LEA_AND_JED: "hoenn-slateport-city", JOHN_AND_JAY_1: "hoenn-meteor-falls", KIRA_AND_DAN_1: "hoenn-abandoned-ship",
};
function build(constant) {
  const body = blocks.get(constant);
  if (!body) throw Error("Missing trainer " + constant);
  if (!/\.doubleBattle = TRUE/.test(body)) throw Error("Not a double battle: " + constant);
  const pic = body.match(/trainerPic = TRAINER_PIC_(\w+)/)[1].toLowerCase();
  const cls = title(body.match(/trainerClass = TRAINER_CLASS_(\w+)/)[1].replaceAll("_", " ")).replace("Sr And Jr", "Sr. and Jr.").replace("Sis And Bro", "Sis and Bro");
  const name = body.match(/\.trainerName = _\("([^"]*)"\)/)[1];
  const items = [...(body.match(/\.items = \{([^}]*)\}/)?.[1] || "").matchAll(/ITEM_(\w+)/g)].map((m) => id(m[1])).filter((x) => x !== "none");
  const partyBody = parties.get(body.match(/\.party = \w+\((\w+)\)/)[1]);
  const rows = [...partyBody.matchAll(/\{([\s\S]*?)\n\s*\}/g)].map((m) => m[1]).map((b) => ({
    iv: +b.match(/\.iv = (\d+)/)[1], level: +b.match(/\.lvl = (\d+)/)[1], species: b.match(/\.species = SPECIES_(\w+)/)[1],
    item: b.match(/\.heldItem = ITEM_(\w+)/)?.[1],
    moves: (b.match(/\.moves = \{([^}]*)\}/)?.[1] || "").split(",").map((x) => x.trim().replace("MOVE_", "").toLowerCase()).filter((x) => x && x !== "none"),
  }));
  let hash = 0;
  const low = 0x80; // a double battle's personality byte, as in Emerald's CreateNPCTrainerParty
  const display = title(name);
  return {
    id: "hoenn-" + constant.toLowerCase(),
    class: cls,
    name: display,
    double: true,
    region: "hoenn",
    kind: "route",
    pic: "hoenn_" + pic,
    sourcePic: pic,
    items,
    party: rows.map((r) => {
      const data = speciesData(names.get(r.species));
      if (!data) throw Error("Unknown species " + r.species);
      hash += textHash(name) + textHash(names.get(r.species));
      const personality = ((hash << 8) + low) >>> 0, iv = Math.floor((r.iv * 31) / 255), threshold = data.genderThreshold ?? 255, abilitySlot = personality & 1;
      return {
        species: data.name,
        level: r.level,
        personality,
        nature: NATURES[personality % 25],
        gender: threshold === 255 ? "N" : threshold === 254 ? "F" : low < threshold ? "F" : "M",
        abilitySlot,
        ability: data.abilities[abilitySlot] || data.abilities[0],
        ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, iv])),
        evs: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
        ...(r.moves.length ? { moveIds: r.moves.map((m) => ({ faintattack: "feintattack", hijumpkick: "highjumpkick" })[id(m)] || id(m)) } : {}),
        ...(r.item && r.item !== "NONE" ? { heldItem: id(r.item) } : {}),
      };
    }),
  };
}
const areas = {};
for (const [constant, area] of Object.entries(PLACES)) {
  const entry = build(constant);
  // The stronger parties later in the same family (AMY_AND_LIV_2, _3, ...), in order.
  const base = constant.replace(/_1$/, "");
  const tiers = [];
  if (constant.endsWith("_1")) for (let n = 2; blocks.has(`${base}_${n}`); n++) tiers.push(build(`${base}_${n}`).party);
  // Stronger fights only, easiest first (the numbering in the source is not always in order of strength).
  const strength = (party) => party.reduce((n, m) => n + m.level, 0) / party.length;
  const later = tiers.filter((t) => strength(t) > strength(entry.party)).sort((a, b) => strength(a) - strength(b));
  (areas[area] ??= []).push(later.length ? { ...entry, tiers: later } : entry);
}
await writeFile("shared/data/hoenn-double-trainers.json", JSON.stringify({ provenance: { revision, note: "Emerald double-battle trainers (first tier only), built by scripts/build-hoenn-double-trainers.mjs" }, areas }, null, 2) + "\n");
console.log(`${Object.values(areas).flat().length} double-battle trainers in ${Object.keys(areas).length} places`);
