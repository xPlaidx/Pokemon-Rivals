import React from "react";
import { areaQuestsAt } from "../shared/area-quests.js";
import { Sprite, Icon } from "./art";

export default function AreaQuests({ player, area, busy, blocked, onClaim, hideHeading = false }) {
  const quests = area ? areaQuestsAt(player, area.id) : ["viridian-city", "vermilion-city", "fuchsia-city", "celadon-city"].flatMap(id => areaQuestsAt(player,id).map(q => ({...q, location: {"viridian-city":"Viridian Forest", "vermilion-city":"Vermilion City", "fuchsia-city":"Fuchsia City", "celadon-city":"Celadon City"}[id]})));
  if (!quests.length) return null;
  return <section className="area-quests" aria-label={area ? "Area quests" : "Oak field quests"}>
    {!hideHeading && <h2>{area ? "Area quests" : "Field quests"}</h2>}
    {quests.map(q => <article className="panel area-quest" key={q.id} aria-label={q.title}>
      <div className="area-quest-heading">
        {q.id === "celadon-eevee-team" ? <Sprite species="Eevee" size={52} /> : <Icon name="explore" size={30} />}
        <div><h3>{q.title}</h3><strong>{q.reward}</strong></div>
      </div>
      {q.location && <small className="muted">Location: {q.location}</small>}
      <p>{q.text}</p>
      <div className="area-quest-progress"><progress value={q.value} max={q.target} aria-label={`${q.title} progress`} /><span>{q.value}/{q.target}</span></div>
      {q.speciesTarget && <small>Different species: {q.species}/{q.speciesTarget}</small>}
      <small className="muted">{q.note}</small>
      <button className="btn secondary" disabled={busy || blocked || q.claimed || !q.ready} onClick={() => onClaim(q.id)}>{q.claimed ? "Received" : "Claim reward"}</button>
    </article>)}
  </section>;
}
