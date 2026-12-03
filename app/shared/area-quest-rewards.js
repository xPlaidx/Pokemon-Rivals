import { TICKET_UPGRADES, ticketQuest, ticketCapacity, ticketDaily } from "./ticket-capacity.js";
import { ensureTrainer, trainerLevel, assertAreaUnlocked } from "./trainer-progress.js";
import { ensureAreaQuests, ROD_QUESTS, fishingReady, rodEarned, EEVEE_QUEST, PORYGON_QUEST } from "./area-quests.js";
import { claimGift } from "./gifts.js";

// Shared by local Guest and the authoritative account route. Request bodies never supply progress or rewards.
export function claimAreaQuest(p, id, createPokemon, now = Date.now()) {
  const rod = ROD_QUESTS.find(q => q.id === id);
  const ticket = TICKET_UPGRADES.find(q => q.id === id);
  if (!rod && !ticket && id !== EEVEE_QUEST && id !== PORYGON_QUEST) throw Error("Unknown area quest.");
  if (p.gymRun?.active || p.leagueRun?.active) throw Error("Finish your battle or run before claiming an area quest.");
  // Rod and ticket rewards can be claimed mid-battle; the Eevee and Porygon gifts join your Pokémon, so they wait.
  if (p.encounter && (id === EEVEE_QUEST || id === PORYGON_QUEST)) throw Error("Finish your battle before receiving this Pokémon.");
  const draft = structuredClone(p);
  ensureTrainer(draft);
  const q = ensureAreaQuests(draft);
  if (ticket) {
    if (q.claimed[id]) throw Error("You already received this quest reward.");
    const quest = ticketQuest(draft);
    if (quest?.id !== id || !quest.ready) throw Error("Complete the current ticket research first.");
    const before = ticket.kind === "capacity" ? ticketCapacity(draft) : ticketDaily(draft);
    q.claimed[id] = { at: now };
    Object.assign(p, draft);
    if (ticket.kind === "daily")
      return { pokemon: null, title: "Daily tickets increased", lines: [`Daily tickets ${before} → ${ticketDaily(p)}.`, `You now earn ${ticketDaily(p)} tickets every day.`] };
    return { pokemon: null, title: "Ticket pouch expanded", lines: [`Ticket capacity ${before} → ${ticketCapacity(p)}.`, "You can now save 5 more tickets."] };
  }
  const area = rod?.area || "celadon-city";
  assertAreaUnlocked(draft, area);
  let pokemon = null;
  if (rod) {
    if (rodEarned(draft, rod.method, rod.region || "kanto")) throw Error("You already received this quest reward.");
    if (!fishingReady(draft, rod)) throw Error(`${rod.text}${rod.previous ? " Claim the previous rod first." : ""}`);
  } else if (id === PORYGON_QUEST) {
    if (draft.gifts?.["celadon-porygon"]) throw Error("You already received this Porygon.");
    if (!q.porygonExpedition) throw Error("Complete Digital Discovery first.");
    pokemon = claimGift(draft, "celadon-porygon", createPokemon, now);
  } else {
    if (draft.gifts?.["celadon-eevee"]) throw Error("You already received this Eevee.");
    if (!q.eeveeExpedition) throw Error("Complete Eevee’s expedition first.");
    pokemon = claimGift(draft, "celadon-eevee", createPokemon, now);
  }
  q.claimed[id] = { at: now };
  Object.assign(p, draft);
  return { pokemon, title: pokemon ? `${pokemon.species} received` : `${rod.name} received`, lines: pokemon ? [`${pokemon.species} is waiting in your Collection.`] : [!rod.level || trainerLevel(p) >= rod.level ? `${rod.name} encounters are now available.` : `Your ${rod.name} will be usable at Trainer Lv. ${rod.level}.`] };
}
