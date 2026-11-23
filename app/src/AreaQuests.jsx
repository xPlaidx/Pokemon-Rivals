import { ItemIcon } from "./item-art";
import React from "react";
import { areaQuestsAt, ROD_QUESTS } from "../shared/area-quests.js";
import { Sprite, Icon } from "./art";

const locations = {"pallet-town":"Professor Oak’s Lab","viridian-city":"Viridian Forest", "vermilion-city":"Vermilion City", "fuchsia-city":"Fuchsia City", "celadon-city":"Celadon City"};
const art = {"viridian-bait-study":"Caterpie", "vermilion-fisherman":"Magikarp", "fuchsia-fishing-survey":"Goldeen", "celadon-eevee-team":"Eevee"};
export default function AreaQuests({ player, area, busy, blocked, onClaim, hideHeading = false }) {
  const available = area ? areaQuestsAt(player, area.id) : Object.entries(locations).flatMap(([id, location]) => areaQuestsAt(player, id).map(q => ({...q, location})));
  const rods = ROD_QUESTS.map(r => areaQuestsAt(player, r.area)[0]);
  const nextRod = rods.find(q => !q.claimed);
  const quests = available.filter(q => !q.claimed && (!rods.some(r => r.id === q.id) || q.id === nextRod?.id));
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
    {q.ready ? <button className="btn primary" disabled={busy || blocked} onClick={() => onClaim(q.id)}>Claim reward</button> : <small className="goal-status">In progress</small>}
  </article>;
  return <section className="area-quests" aria-label={area ? "Area quests" : "Field Research"}>
    {!hideHeading && <h2 className="goals-section"><Icon name="explore" size={24} />{area ? "Area quests" : "Field Research"}</h2>}
    {quests.map(q => rods.some(r => r.id === q.id) ? <section className="panel fishing-goal-chain" aria-label="Fishing lessons" key="fishing">
      <div className="fishing-goal-heading"><h3>Fishing lessons</h3><span>Stage {rods.findIndex(r => r.id === q.id) + 1} of {rods.length}</span></div>
      <div className="fishing-goal-stages" aria-label="Fishing rod stages">
        {rods.map(r => <span key={r.id} data-done={r.claimed} aria-current={r.id === q.id ? "step" : undefined}><i aria-hidden="true" />{r.reward}</span>)}
      </div>
      {card(q, true)}
    </section> : card(q))}
  </section>;
}
