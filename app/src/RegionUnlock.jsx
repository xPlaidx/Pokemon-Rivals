import React, { useState } from "react";
import { Sprite } from "./art";
import { SwipePage } from "./ui";
import { REGION_STARTERS, levelCapIn } from "../shared/region-progress.js";

// Professor Oak's offer once Kanto's Champion is beaten: Johto opens and the player picks a partner for it.
// `onChoose(species)` opens the region; `onClose` keeps the offer for later (it is always on the Expeditions page).
export default function RegionUnlock({ player, region = "johto", busy, onChoose, onClose }) {
  const [step, setStep] = useState(0),
    [pick, setPick] = useState(null),
    starters = REGION_STARTERS[region] || [],
    cap = levelCapIn({ badges: [] }, region);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} className="panel modal region-unlock" role="dialog" aria-modal="true" aria-labelledby="region-unlock-title">
        <img className="oak-portrait" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="64" height="64" />
        {step === 0 ? (
          <>
            <h2 id="region-unlock-title">Champion of Kanto!</h2>
            <p>
              Congratulations{player?.name ? `, ${player.name}` : ""}! Your journey does not end here. A new region, Johto, lies to the west,
              with new Pokémon, eight new Gyms and a League of its own.
            </p>
            <p className="muted">
              Pokémon there start small. Johto has its own level cap, beginning at Lv. {cap}, so a strong Kanto team may need a few lower-level
              friends to come along. Kanto stays open whenever you want to return.
            </p>
            <button type="button" className="btn primary" onClick={() => setStep(1)} autoFocus>
              Choose a partner
            </button>
            <button type="button" className="btn secondary" onClick={onClose}>
              Later
            </button>
          </>
        ) : (
          <>
            <h2 id="region-unlock-title">Choose your Johto partner</h2>
            <p className="muted">It joins your party at Lv. 5, and you can still change your team any time.</p>
            <div className="region-unlock-starters">
              {starters.map((name) => (
                <button key={name} type="button" className={`region-unlock-starter${pick === name ? " is-picked" : ""}`} aria-pressed={pick === name} onClick={() => setPick(name)}>
                  <Sprite species={name} size={88} />
                  <strong>{name}</strong>
                </button>
              ))}
            </div>
            <button type="button" className="btn primary" disabled={!pick || busy} onClick={() => onChoose(pick)}>
              {pick ? `Take ${pick}` : "Pick one"}
            </button>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setStep(0)}>
              Back
            </button>
          </>
        )}
      </SwipePage>
    </div>
  );
}
