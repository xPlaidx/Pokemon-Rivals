import React from "react";
import { Sprite } from "./art";
import { ItemIcon } from "./item-art";
import { speciesLabel } from "../shared/game-data.js";
import { evYieldText } from "./hunt-session.js";
export default function HuntSummary({ session, onContinue }) {
  const count = (outcome) => session.records.filter((r) => r.outcome === outcome).length;
  const caught = session.records.flatMap((r) => r.caught ? [r.caught] : []);
  return <div className="modal-backdrop">
    <section className="panel modal hunt-summary" role="dialog" aria-modal="true" aria-labelledby="hunt-summary-title">
      <h2 id="hunt-summary-title">Hunt summary</h2>
      <p className="muted">{session.area}</p>
      <div className="hunt-summary-scroll">
        <dl className="hunt-summary-totals">
          {[["Battles", session.records.length], ["Defeated", count("win")], ["Caught", count("catch")], ["Fled", count("flee")], ["Lost / drawn", count("loss")]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          <div><dt>Research</dt><dd>+{session.research}</dd></div>
          <div><dt>Trainer EXP</dt><dd>+{session.trainerXP}</dd></div>
          <div><dt>Pokédollars</dt><dd>{session.money < 0 ? "−" : "+"}₽{Math.abs(session.money).toLocaleString()}</dd></div>
        </dl>
        <h3>Pokémon EXP</h3>
        {Object.values(session.xp).length ? <ul className="hunt-summary-list">{Object.values(session.xp).map(({ mon, amount }) => <li key={mon.id}><Sprite species={mon.species} shiny={mon.shiny} size={36} /><span>{mon.nickname || speciesLabel(mon.species)}</span><strong>+{amount} EXP</strong></li>)}</ul> : <p className="muted">No EXP earned</p>}
        <p><strong>EVs gained:</strong> {evYieldText(session.evs)}</p>
        <h3>Items received</h3>
        {Object.values(session.items).length ? <ul className="hunt-summary-list">{Object.values(session.items).map(({ id, name, amount }) => <li key={id}><ItemIcon id={id} size={28} /><span>{name}</span><strong>×{amount}</strong></li>)}</ul> : <p className="muted">No items received</p>}
        {caught.length > 0 && <><h3>Pokémon caught</h3><ul className="hunt-summary-list">{caught.map((mon, i) => <li key={mon.id || i}><Sprite species={mon.species} shiny={mon.shiny} size={40} /><span>{speciesLabel(mon.species)}{mon.shiny ? " · Shiny" : ""}</span><strong>Lv. {mon.level}</strong></li>)}</ul></>}
      </div>
      <button type="button" className="btn primary" autoFocus onClick={onContinue}>Continue</button>
    </section>
  </div>;
}
