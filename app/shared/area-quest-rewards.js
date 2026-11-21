import { ensureTrainer, trainerLevel, assertAreaUnlocked } from "./trainer-progress.js";
import { ensureAreaQuests, ROD_QUESTS, fishingReady, rodEarned, EEVEE_QUEST } from "./area-quests.js";
import { claimGift } from "./gifts.js";

// Shared by local Guest and the authoritative account route. Request bodies never supply progress or rewards.
export function claimAreaQuest(p, id, createPokemon, now = Date.now()) {
  const rod = ROD_QUESTS.find(q => q.id === id);
  if (!rod && id !== EEVEE_QUEST) throw Error("Unknown area quest.");
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active) throw Error("Finish your battle or run before claiming an area quest.");
  const draft = structuredClone(p);
  ensureTrainer(draft);
  const q = ensureAreaQuests(draft);
  const area = rod?.area || "celadon-city";
  assertAreaUnlocked(draft, area);
  let pokemon = null;
  if (rod) {
    if (rodEarned(draft, rod.method)) throw Error("You already received this quest reward.");
    if (!fishingReady(draft, rod)) throw Error(`${rod.text}${rod.previous ? " Claim the previous rod first." : ""}`);
  } else {
    if (draft.gifts?.["celadon-eevee"]) throw Error("You already received this Eevee.");
    if (!q.eeveeExpedition) throw Error("Complete Eevee’s expedition first.");
    pokemon = claimGift(draft, "celadon-eevee", createPokemon, now);
  }
  q.claimed[id] = { at: now };
  Object.assign(p, draft);
  return { pokemon, title: pokemon ? "Eevee received" : `${rod.name} received`, lines: pokemon ? ["Eevee is waiting in your Collection."] : [trainerLevel(p) >= rod.level ? `${rod.name} encounters are now available.` : `Your ${rod.name} will be usable at Trainer Lv. ${rod.level}.`] };
}
