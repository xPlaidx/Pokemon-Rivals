import { ItemIcon } from "./item-art";
import React from "react";
import { areaQuestsAt, ROD_QUESTS, rodChain } from "../shared/area-quests.js";
import { Sprite, Icon } from "./art";

const locations = {"pallet-town":"Professor Oak’s Lab","viridian-city":"Viridian Forest", "vermilion-city":"Vermilion City", "fuchsia-city":"Fuchsia City", "celadon-city":"Celadon City", ...Object.fromEntries(ROD_QUESTS.filter(q => q.region).map(q => [q.area, q.place]))};
const art = {"johto-old-rod":"Pidgey", "johto-good-rod":"Magikarp", "johto-super-rod":"Corsola", "hoenn-old-rod":"Zubat", "hoenn-good-rod":"Magikarp", "hoenn-super-rod":"Wailmer", "sinnoh-old-rod":"Bidoof", "sinnoh-good-rod":"Magikarp", "sinnoh-super-rod":"Lumineon", "viridian-bait-study":"Caterpie", "vermilion-fisherman":"Magikarp", "fuchsia-fishing-survey":"Goldeen", "celadon-eevee-team":"Eevee", "celadon-digital-discovery":"Porygon"};
// The unclaimed Field Research / area quests a screen lists. One chain of fishing lessons per region shows only its next step.
export function areaQuestList(player, area, { only, skipTickets = false } = {}) {
  const available = area ? areaQuestsAt(player, area.id) : Object.entries(locations).flatMap(([id, location]) => areaQuestsAt(player, id).map(q => ({...q, location})));
  // One chain of fishing lessons per region (a region shows once it is open); only each chain's next step is listed.
  const chains = ["kanto", "johto", "hoenn", "sinnoh"].map(region => rodChain(region).flatMap(r => areaQuestsAt(player, r.area)));
  const isRod = q => ROD_QUESTS.some(r => r.id === q.id);
  const next = chains.map(chain => chain.find(q => !q.claimed)?.id);
  // Oak’s ticket supplies are Research’s Field Research; `skipTickets` keeps them off the Goals screen. `only` splits ready from waiting.
  const quests = available.filter(q => !q.claimed && (!isRod(q) || next.includes(q.id)) && !(skipTickets && /^ticket-(capacity|daily)-/.test(q.id)) && (only === "ready" ? q.ready : only === "waiting" ? !q.ready : true));
  const completed = available.filter(q => q.claimed && !(skipTickets && /^ticket-(capacity|daily)-/.test(q.id)));
  return { quests, completed, chains, isRod };
}
export default function AreaQuests({ player, area, busy, blocked, inBattle = false, onClaim, hideHeading = false, only, skipTickets = false }) {
  const { quests, chains, isRod } = areaQuestList(player, area, { only, skipTickets });
  if (!quests.length) return null;
  const card = (q, nested = false) => <article className={`${nested ? "" : "panel "}area-quest${q.ready ? " is-ready" : ""}`} id={`goal-${q.id}`} key={q.id} aria-label={q.title}>
    <div className="area-quest-heading">
      {/^ticket-(capacity|daily)-/.test(q.id) ? <ItemIcon id="ticket" size={40} /> : <Sprite species={art[q.id] || "Eevee"} size={40} />}
      <div><h3>{q.title}</h3><strong>{q.reward}</strong></div>
    </div>
    {q.location && <small className="muted">Location: {q.location}</small>}
    <p>{q.text}</p>
    <div className="area-quest-progress"><progress value={q.value} max={q.target} aria-label={`${q.title} progress`} /><span>{q.value}/{q.target}</span></div>
    {q.speciesTarget && <small>Different species: {q.species}/{q.speciesTarget}</small>}
    <small className="muted">{q.note}</small>
    {q.ready ? <button className="btn primary" disabled={busy || blocked || (inBattle && /^celadon-(eevee-team|digital-discovery)$/.test(q.id))} onClick={() => onClaim(q.id)}>Claim reward</button> : <small className="goal-status">In progress</small>}
  </article>;
  return <section className="area-quests" aria-label={area ? "Area quests" : "Field Research"}>
    {!hideHeading && !only && !skipTickets && <h2 className="goals-section"><Icon name="explore" size={24} />{area ? "Area quests" : "Field Research"}</h2>}
    {quests.map(q => {
      if (!isRod(q)) return card(q);
      const rods = chains.find(chain => chain.some(r => r.id === q.id));
      const heading = q.region ? `${{ johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" }[q.region]} fishing lessons` : "Fishing lessons";
      return <section className="panel fishing-goal-chain" aria-label={heading} key={q.region || "fishing"}>
        <div className="fishing-goal-heading"><h3>{heading}</h3><span>Stage {rods.findIndex(r => r.id === q.id) + 1} of {rods.length}</span></div>
        <div className="fishing-goal-stages" aria-label="Fishing rod stages">
          {rods.map(r => <span key={r.id} data-done={r.claimed} aria-current={r.id === q.id ? "step" : undefined}><i aria-hidden="true" />{r.reward}</span>)}
        </div>
        {card(q, true)}
      </section>;
    })}
  </section>;
}
