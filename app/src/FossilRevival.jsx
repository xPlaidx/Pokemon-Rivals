import React, { useEffect, useState } from "react";
import { FOSSILS, FOSSIL_REVIVE_COST, FOSSIL_REVIVE_TICKETS, fossilById } from "../shared/fossils.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { Sprite } from "./art";
import LabFold from "./LabFold";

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
  const usesTickets = player.fossilTicketsVersion === 1;
  const canPay = usesTickets
    ? player.simulated || (player.tickets ?? 0) >= FOSSIL_REVIVE_TICKETS
    : (player.research ?? 0) >= FOSSIL_REVIVE_COST;
  const cost = usesTickets ? `${FOSSIL_REVIVE_TICKETS} ticket` : `${FOSSIL_REVIVE_COST} RP`;
  const startPath = usesTickets ? "oak/fossil-start-ticket" : "oak/fossil-start";
  return (
    <LabFold id="fossils" title="Fossil Revival" count={job && now >= job.endsAt ? "Ready to collect" : `${found.length}/${total} found`} className="obj-section fossil-revival">
      <p className="muted">Caves and mountains sometimes hold fossils. If you find one, bring it to Professor Oak!</p>
      {usesTickets && held.length > 0 && !job && !canPay && (
        <p className="small muted">You need 1 Expedition Ticket to revive a fossil.</p>
      )}
      {active && (
        <div className="fossil-row fossil-job">
          <Sprite species={active.species} form={active.form} gender={active.gender} size={40} />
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
            <button type="button" className="btn secondary" disabled={busy || !!job || !canPay} onClick={act(startPath, id)}>
              {job ? "Busy" : `Revive · ${cost}`}
            </button>
          </div>
        );
      })}
      {!job && !held.length && <p className="small muted">No fossils to revive yet.</p>}
    </LabFold>
  );
}
