import React, { useEffect, useState } from "react";
import { FOSSILS, FOSSIL_REVIVE_COST, fossilById } from "../shared/fossils.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { Sprite } from "./art";

const left = (ms) => {
  const m = Math.max(0, Math.ceil(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};
export default function FossilRevival({ player, busy, blocked, onBlocked, onRequest }) {
  const state = player.fossils || {};
  const found = state.found || [], held = state.held || [], job = state.project || null;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!job) return undefined;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [job?.endsAt]);
  const total = FOSSILS.filter((f) => speciesAvailable(player, f.species)).length;
  const act = (path, id) => () => (blocked ? onBlocked?.() : onRequest(path, id));
  const active = job && fossilById(job.fossil);
  return (
    <section className="panel fossil-revival" aria-label="Fossil Revival">
      <header>
        <h3>Fossil Revival</h3>
        <small>{found.length}/{total} found</small>
      </header>
      <p className="muted">Caves and mountains sometimes hold a fossil (1% per encounter, one of each). Oak revives one at a time into an egg for {FOSSIL_REVIVE_COST} research points.</p>
      {active && (
        <div className="fossil-row fossil-job">
          <Sprite species={active.species} size={40} />
          <div>
            <strong>{active.name}</strong>
            <small>{now >= job.endsAt ? "Ready to collect" : `${left(job.endsAt - now)} left`}</small>
          </div>
          <button type="button" className="btn primary" disabled={busy || now < job.endsAt} onClick={act("oak/fossil-collect")}>Collect egg</button>
        </div>
      )}
      {held.map((id) => {
        const f = fossilById(id);
        return (
          <div key={id} className="fossil-row">
            <span className="fossil-badge" aria-hidden="true">{f.name[0]}</span>
            <div>
              <strong>{f.name}</strong>
              <small>Revives into {f.species}</small>
            </div>
            <button type="button" className="btn secondary" disabled={busy || !!job || (player.research || 0) < FOSSIL_REVIVE_COST} onClick={act("oak/fossil-start", id)}>
              {job ? "Busy" : `Revive · ${FOSSIL_REVIVE_COST}`}
            </button>
          </div>
        );
      })}
      {!job && !held.length && <p className="small muted">No fossils to revive yet.</p>}
    </section>
  );
}
