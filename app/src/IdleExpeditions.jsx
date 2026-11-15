import { useGamePreferences } from "./game-preferences";
import { SwipePage } from "./ui";
import { ITEMS, projectReady } from "../shared/items.js";
import { ItemIcon } from "./item-art";
import { areaFor } from "../shared/expeditions.js";
import React, { useEffect, useRef, useState } from "react";
import { Sprite, Icon, TrainerPic } from "./art";
function duration(ms, remaining = false) {
  if (remaining) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }
  const mins = Math.max(
    0,
    remaining ? Math.ceil(ms / 60000) : Math.floor(ms / 60000),
  );
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}
// Same thresholds as the battle HP bar: green above half, yellow above
// about a fifth, red below that.
function hpTone(hp, maxhp) {
  const filled = Math.max(1, Math.floor((48 * hp) / maxhp));
  return filled > 24 ? "hp-green" : filled > 9 ? "hp-yellow" : "hp-red";
}
import { idleBonus, MATCH } from "../shared/idle-bonus.js";
export default function IdleExpeditions({
  p,
  regions,
  startRegion,
  onCloseStart,
  onStart,
  onAck,
  onFinish,
  onRecall,
  busy,
  blocked,
  viewRequest,
  onClose,
}) {
  const [open, setOpen] = useState(null),
    [result, setResult] = useState(null),
    [now, setNow] = useState(Date.now()),
    [balls, setBalls] = useState(0),
    [great, setGreat] = useState(0),
    [ultra, setUltra] = useState(0),
    [sent, setSent] = useState([]),
    [dontShow, setDontShow] = useState(false);
  const squad = p.teamIds.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const [prefs, setPrefs] = useGamePreferences();
  const compact = !!prefs.skipIdlePlan;
  const panel = useRef(null);
  const session = p.idleExpedition,
    summary = p.idleSummary;
  const plannedId =
    typeof startRegion === "object" ? startRegion?.region : startRegion;
  const location = (id) => `Kanto: ${areaFor(id)?.name || id}`;
  const bonus = idleBonus(squad.filter((c) => sent.includes(c.id)), plannedId, startRegion?.method);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (startRegion) {
      // Everyone but the last party member goes by default; the player can change who.
      setSent(squad.length > 1 ? squad.slice(0, -1).map((c) => c.id) : squad.map((c) => c.id));
      setBalls(Math.min(10, p.balls));
      setGreat(0);
      setUltra(0);
      setDontShow(false);
    }
  }, [startRegion]);
  useEffect(() => {
    if (viewRequest) {
      setNow(Date.now());
      setResult(null);
      setOpen("review");
    }
  }, [viewRequest]);
  const visible = !blocked && (startRegion || open);
  function close() {
    if (busy) return;
    if (startRegion) onCloseStart();
    else if (result) setResult(null);
    else {
      setOpen(null);
      onClose?.();
      if (!session && summary && !summary.acknowledged) onAck(summary.id);
    }
  }
  useEffect(() => {
    if (!visible) return;
    const previous = document.activeElement,
      box = panel.current;
    box?.querySelector("button")?.focus();
    function keys(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const controls = [
            ...box.querySelectorAll(
              "button:not(:disabled),input:not(:disabled)",
            ),
          ],
          first = controls[0],
          last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    box?.addEventListener("keydown", keys);
    return () => {
      box?.removeEventListener("keydown", keys);
      previous?.focus();
    };
  }, [visible, startRegion, open, busy, summary?.id, result]);
  const data = session || summary;
  const encounters = data?.encounters || [];
  const results = ["Caught", "Defeated"];
  const rows = encounters.filter((e) => e.result === result);
  const locationTitle = data && (
    <div className="idle-location">
      <img
        src={`${import.meta.env.BASE_URL}emerald/scenes/${areaFor(data.region)?.id || data.region}.png`}
        alt=""
        width="44"
        height="44"
      />
      <strong>{location(data.region)}</strong>
    </div>
  );
  const metrics = data && (
    <>
      <dl className="idle-metrics">
        {session && (
          <>
            <div>
              <dt>Time remaining</dt>
              <dd>{duration(session.endsAt - now, true)}</dd>
            </div>
            <div>
              <dt>Time explored</dt>
              <dd>
                {duration(Math.min(now, session.endsAt) - session.startedAt)}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>Encounters</dt>
          <dd>
            {encounters.length}
            {session ? "/24" : ""}
          </dd>
        </div>
        {Number.isInteger(data.ballsRemaining) && (
          <div>
            <dt>Balls Remaining</dt>
            <dd>{data.ballsRemaining}</dd>
          </div>
        )}
        {!session && (
          <>
            <div>
              <dt>Balls used</dt>
              <dd>
                {summary.ballsSpent +
                  summary.greatSpent +
                  (summary.ultraSpent || 0)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {!session && (
        <ul className="battle-inline-reward-list rewards-chips idle-reward-chips">
          {[
            [summary.research, "Research points", "research"],
            [summary.xp, "Party EXP", "party"],
            [summary.candies, "Candy", "candy"],
          ]
            .filter(([n]) => n > 0)
            .map(([n, label, icon], i) => (
              <li key={label} style={{ "--i": i }}>
                {icon === "candy" ? (
                  <ItemIcon id="candy" size={20} />
                ) : icon === "party" ? (
                  <Icon name="collection" size={18} />
                ) : (
                  <Icon name={icon} size={18} />
                )}
                +{n} {label}
              </li>
            ))}
        </ul>
      )}
      {!session && summary.trainer && (
        <section
          className="panel idle-trainer-result"
          aria-label="Trainer battle"
          data-won={summary.trainer.won}
        >
          <TrainerPic pic={summary.trainer.pic} size={56} />
          <div>
            <strong>
              {summary.trainer.won ? "Won against" : "Lost to"}{" "}
              {summary.trainer.name}
            </strong>
            <small>
              A trainer challenged your team at the end of the expedition.
              {summary.trainer.won
                ? ` +${summary.trainer.trainerXp} Trainer EXP · +${summary.trainer.xp} Party EXP`
                : " Your team fought on its remaining strength."}
              {summary.trainer.won && summary.trainer.items?.balls
                ? ` · +${summary.trainer.items.balls} Poké Balls`
                : ""}
            </small>
          </div>
        </section>
      )}
      <div className="idle-result-cards">
        {results.map((label) => (
          <button
            className="btn secondary"
            key={label}
            onClick={() => setResult(label)}
          >
            <strong>Pokémon {label}</strong>
            <span>{encounters.filter((e) => e.result === label).length}</span>
            <Icon name="chevron" size={16} />
          </button>
        ))}
        {!session && (
          <button
            className="btn secondary idle-trainers-button"
            onClick={() => setResult("trainers")}
          >
            <strong>Trainers fought</strong>
            <span>{summary.trainer ? 1 : 0}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        {!!data.party?.length && (
          <button
            className="btn secondary idle-party-status-button"
            onClick={() => setResult("party")}
          >
            <strong>Party Status</strong>
            <span>{data.party.length}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}
      </div>
    </>
  );
  return (
    <>
      {visible && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <SwipePage
            back={busy ? null : close}
            forwardedRef={panel}
            className={`panel modal idle-modal ${!session && !result && !startRegion && summary?.reason !== "Party fainted" ? "idle-success" : ""} ${result ? "idle-result-screen" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="idle-title"
          >
            <div className="panel-heading">
              {!session &&
                !result &&
                !startRegion &&
                summary?.reason !== "Party fainted" && (
                  <span className="rewards-badge idle-success-badge">
                    <Icon name="check" size={22} />
                  </span>
                )}
              <h2 id="idle-title">
                {startRegion
                  ? compact
                    ? "Start idle expedition"
                    : "Plan idle expedition"
                  : result
                    ? result === "party"
                      ? "Party Status"
                      : result === "trainers"
                        ? "Trainers fought"
                        : `Pokémon ${result}`
                    : session
                      ? "Progress Summary"
                      : summary?.reason === "Party fainted"
                        ? "Expedition ended early"
                        : "Success!"}
              </h2>
              <button
                className="icon-button"
                aria-label={
                  result
                    ? "Back to expedition summary"
                    : "Close expedition summary"
                }
                disabled={busy}
                onClick={close}
              >
                <Icon name={result ? "back" : "close"} />
              </button>
            </div>
            {startRegion ? (
              <>
                <p>
                  <strong>{location(plannedId)}</strong> · 4 hours · 1 ticket
                </p>
                {session && session.region !== plannedId && (
                  <p className="idle-warning">
                    Starting here ends your current idle expedition and uses
                    another ticket.
                  </p>
                )}
                {!compact && (
                  <>
                <p>
                  One wild encounter every ten minutes, up to 24. Your party
                  battles automatically, with less effective catches than active
                  play. Results arrive at the end.
                </p>
                <p>
                  The Pokémon you send head out with the HP and PP they have now, those carry
                  between idle battles, and what is left is what they
                  come home with. Level-ups add HP; level evolutions fully heal
                  HP. If the entire idle party faints, its expedition ends.
                </p>
                <div className="idle-warning">
                  <strong>Your active chain is protected</strong>
                  <p>
                    Idle catches never build or break your active chain.{" "}
                    {p.huntTarget
                      ? `${p.huntTarget} keeps its active-chain shiny boost here; other Pokémon use their usual chance.`
                      : "Track a Pokémon to share its active-chain boost with idle encounters."}
                  </p>
                </div>
                  </>
                )}
                <section className="idle-team" aria-label="Who goes">
                  <h3>Who goes</h3>
                  <p className="fine-print">
                    The Pokémon you send are away from active play until the expedition ends or you recall them.
                    Keep at least one home.
                  </p>
                  <ul className="idle-team-list">
                    {squad.map((c) => {
                      const on = sent.includes(c.id);
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            className={`idle-team-pick${on ? " picked" : ""}`}
                            aria-pressed={on}
                            onClick={() => setSent((now) => (on ? now.filter((x) => x !== c.id) : [...now, c.id]))}
                          >
                            <Sprite species={c.species} shiny={c.shiny} size={36} />
                            <span className="idle-team-name">
                              <strong>{c.nickname || c.species}</strong>
                              <small>Lv. {c.level}</small>
                            </span>
                            <span className="idle-team-state">{on ? "Going" : "Home"}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="idle-bonus" role="status">
                    <small>
                      {areaFor(plannedId)?.name || "This area"} favors <b>{bonus.favored.join(" and ") || "no type"}</b>
                    </small>
                    <ul>
                      <li data-on={bonus.match > 0}>
                        EXP +{Math.round(bonus.match * MATCH.per * 100)}% <small>({bonus.match} matching, up to {MATCH.cap})</small>
                      </li>
                      {bonus.perks.map((pk) => (
                        <li key={pk.id} data-on={pk.count > 0}>
                          {pk.label} +{pk.percent}% <small>({pk.types.join(", ")}{pk.count ? `: ${pk.count}` : ""})</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
                <div className="idle-ball-inputs">
                  <label>
                    Poké Balls <small className="muted">(you have {p.balls})</small>{" "}
                    <input
                      type="number"
                      min="0"
                      max={Math.min(24, p.balls)}
                      value={balls}
                      onChange={(e) => setBalls(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Great Balls <small className="muted">(you have {p.great})</small>{" "}
                    <input
                      type="number"
                      min="0"
                      max={Math.min(24, p.great)}
                      value={great}
                      onChange={(e) => setGreat(Number(e.target.value))}
                    />
                  </label>
                </div>
                {(p.simulated || projectReady(p, "ultra")) && (
                  <label className="idle-ultra-input">
                    Ultra Balls <small className="muted">(you have {p.ultra || 0})</small>
                    <input
                      type="number"
                      min="0"
                      max={Math.min(24, p.ultra || 0)}
                      value={ultra}
                      onChange={(e) => setUltra(Number(e.target.value))}
                    />
                  </label>
                )}
                {compact ? (
                  <p className="fine-print">
                    Up to 24 balls. Unused balls return at the end.
                  </p>
                ) : (
                  <>
                <p className="fine-print">
                  Reserve up to 24 balls total. Unused balls return at the end.
                  Without balls your party keeps battling, with no catches.
                  Same-location active play costs a separate ticket.
                </p>
                <label className="idle-dont-show">
                  <input
                    type="checkbox"
                    checked={dontShow}
                    onChange={(e) => setDontShow(e.target.checked)}
                  />
                  Don't show this again
                </label>
                  </>
                )}
                <button
                  className="btn primary"
                  disabled={
                    busy ||
                    !p.tickets ||
                    sent.length < 1 ||
                    (squad.length > 1 && sent.length >= squad.length) ||
                    !Number.isInteger(balls) ||
                    !Number.isInteger(great) ||
                    !Number.isInteger(ultra) ||
                    balls < 0 ||
                    great < 0 ||
                    ultra < 0 ||
                    balls > p.balls ||
                    great > p.great ||
                    ultra > (p.ultra || 0) ||
                    balls + great + ultra > 24
                  }
                  onClick={() => {
                    if (dontShow) setPrefs({ skipIdlePlan: true });
                    onStart({
                      region: plannedId,
                      method: startRegion?.method,
                      balls,
                      great,
                      ultra,
                      team: sent,
                    });
                  }}
                >
                  Start idle expedition · 1 ticket
                </button>
              </>
            ) : result === "trainers" ? (
              <>
                {locationTitle}
                {summary?.trainer ? (
                  <section
                    className="panel idle-trainer-result idle-trainer-detail"
                    data-won={summary.trainer.won}
                  >
                    <TrainerPic pic={summary.trainer.pic} size={64} />
                    <div>
                      <strong>
                        {summary.trainer.won ? "Won against" : "Lost to"}{" "}
                        {summary.trainer.name}
                      </strong>
                      <small>
                        {summary.trainer.won
                          ? `+${summary.trainer.trainerXp} Trainer EXP · +${summary.trainer.xp} Party EXP${
                              summary.trainer.items?.balls
                                ? ` · +${summary.trainer.items.balls} Poké Balls`
                                : ""
                            }`
                          : "Your team fought on its remaining strength."}
                      </small>
                      <span className="idle-trainer-party">
                        {(summary.trainer.party || []).map((m, i) => (
                          <span key={i} title={`${m.species} Lv. ${m.level}`}>
                            <Sprite species={m.species} size={40} />
                            <small>Lv. {m.level}</small>
                          </span>
                        ))}
                      </span>
                    </div>
                  </section>
                ) : (
                  <p>
                    No trainers challenged your team on this expedition. One
                    can appear when an expedition runs its full time.
                  </p>
                )}
              </>
            ) : result === "party" ? (
              <>
                {locationTitle}
                <ol className="idle-encounters idle-party-grid">
                  {(data?.party || []).map((c) => {
                    const fainted = c.hp === 0;
                    return (
                      <li key={c.id} className={fainted ? "fainted" : ""}>
                        <Sprite species={c.species} shiny={c.shiny} size={48} />
                        <strong>{c.species}</strong>
                        {Number.isInteger(c.level) && (
                          <span>Lv. {c.level}</span>
                        )}
                        {fainted ? (
                          <span className="idle-party-state">Fainted</span>
                        ) : (
                          <>
                            <span
                              className={`idle-hp-bar ${hpTone(c.hp, c.maxhp)}`}
                              role="img"
                              aria-label={`${c.hp} of ${c.maxhp} HP`}
                            >
                              <i
                                style={{
                                  width: `${Math.max(2, (100 * c.hp) / c.maxhp)}%`,
                                }}
                              />
                            </span>
                            {c.status && (
                              <span className="idle-party-state">
                                {c.status}
                              </span>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            ) : result ? (
              <>
                {locationTitle}
                <ol className="idle-encounters">
                  {rows.map((e, i) => (
                    <li key={e.at || i}>
                      <Sprite species={e.species} shiny={e.shiny} size={48} />
                      <strong>
                        {e.species}
                        {e.shiny ? " ✦" : ""}
                      </strong>
                      {Number.isInteger(e.level) && <span>Lv. {e.level}</span>}
                    </li>
                  ))}
                </ol>
                {rows.length === 0 && (
                  <p>No Pokémon {result.toLowerCase()} yet.</p>
                )}
              </>
            ) : (
              data && (
                <>
                  {locationTitle}
                  {metrics}
                  {session && (
                    <p className="fine-print idle-away">
                      Away: {(session.away ? session.team.filter((c) => session.away.includes(c.id)) : session.team).map((c) => c.nickname || c.species).join(", ")}
                      {session.away ? ". They can't battle until they're back." : "."}
                    </p>
                  )}
                  {session && onRecall && (
                    <button className="btn secondary" disabled={busy} onClick={onRecall}>
                      Recall team now
                    </button>
                  )}
                  {session && p.simulated && (
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={onFinish}
                    >
                      Finish 4 hours now
                    </button>
                  )}
                  {!session && (
                    <>
                      {Object.keys(summary.items || {}).length > 0 && (
                        <section className="rewards-section idle-item-finds">
                          <h3>Items found</h3>
                          <ul className="rewards-tiles">
                            {Object.entries(summary.items).map(([id, n], i) => (
                              <li key={id} style={{ "--i": i }}>
                                <ItemIcon id={id} size={32} />
                                <span>{ITEMS[id]?.name || "Ultra Ball"}</span>
                                <strong className="reward-bubble">×{n}</strong>
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {Object.keys(summary.itemsUsed || {}).length > 0 && (
                        <p className="small muted">
                          Held berries used:{" "}
                          {Object.entries(summary.itemsUsed)
                            .map(([id, n]) => `${ITEMS[id]?.name} ×${n}`)
                            .join(", ")}
                        </p>
                      )}
                      {summary.catches.some((c) => c.shiny) && (
                        <section className="idle-shinies">
                          <h3>Shiny caught!</h3>
                          {summary.catches
                            .filter((c) => c.shiny)
                            .map((c) => (
                              <div className="tracked-partner" key={c.id}>
                                <Sprite species={c.species} shiny size={56} />
                                <strong>
                                  {c.species}
                                  {Number.isInteger(c.level) &&
                                    ` · Lv. ${c.level}`}
                                </strong>
                              </div>
                            ))}
                        </section>
                      )}
                      {summary.evolutions.length > 0 && (
                        <section>
                          <h3>Evolutions</h3>
                          {summary.evolutions.map((e, i) => (
                            <p key={i}>
                              <Sprite
                                species={e.from}
                                shiny={e.shiny}
                                size={36}
                              />{" "}
                              →{" "}
                              <Sprite
                                species={e.to}
                                shiny={e.shiny}
                                size={36}
                              />{" "}
                              {e.from} → {e.to}
                              {Number.isInteger(e.level) && ` · Lv. ${e.level}`}
                            </p>
                          ))}
                        </section>
                      )}
                      {summary.egg && (
                        <p className="idle-egg-note">
                          Your team found a {summary.egg.tier} egg! It is waiting on the Pokémon page, under Eggs.
                        </p>
                      )}
                      {!summary.acknowledged && !p.simulated && (
                        <p className="muted">
                          Tapping Done fully heals your whole party.
                        </p>
                      )}
                      <button
                        className="btn primary"
                        disabled={busy}
                        onClick={close}
                      >
                        Done
                      </button>
                    </>
                  )}
                </>
              )
            )}
          </SwipePage>
        </div>
      )}
    </>
  );
}
