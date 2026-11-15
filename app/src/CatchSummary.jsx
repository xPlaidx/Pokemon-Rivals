import React, { useEffect, useRef } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { natureClass, NatureArrow } from "./NatureMark";
import { Sprite, Icon, TrainerPortrait, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { SwipePage } from "./ui";
import GenderIcon from "./GenderIcon";
import { Celebrate, CountText, CountUp } from "./premium";
export default function CatchSummary({
  pokemon: c,
  message,
  rewards,
  groups,
  onClose,
}) {
  const box = useRef(),
    spriteBox = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    box.current?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        e.preventDefault();
        box.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.isConnected && previous.focus();
    };
  }, []);
  return (
    <div className="catch-summary-backdrop" onClick={onClose}>
      <SwipePage
        forwardedRef={box}
        back={onClose}
        className="panel catch-summary"
        role="dialog"
        aria-modal="true"
        aria-label="Pokémon caught"
        onClick={(e) => e.stopPropagation()}
      >
        <Celebrate kind={c.shiny ? "shiny" : "catch"} anchor={spriteBox} />
        <div className="catch-summary-heading">
          <span className="rewards-badge">
            <Icon name="check" size={22} />
          </span>
          <span className="eyebrow">CAUGHT!</span>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close catch summary"
          >
            <Icon name="close" />
          </button>
        </div>
        <span className="catch-sprite" ref={spriteBox}>
          <Sprite species={c.species} shiny={c.shiny} size={120} />
        </span>
        <h2>
          {c.species}
          <GenderIcon gender={c.gender} />
          {c.shiny && <ShinyMark />}
        </h2>
        <p className="catch-pills">
          <strong className="reward-bubble">Lv. {c.level}</strong>
          <strong className="reward-bubble">{c.nature || "Serious"} nature</strong>
        </p>
        <dl className="catch-stats">
          {Object.entries({
            hp: "HP",
            atk: "Attack",
            def: "Defense",
            spa: "Sp. Attack",
            spd: "Sp. Defense",
            spe: "Speed",
          }).map(([id, label]) => (
            <div key={id}>
              <dt className={natureClass(c.nature, id)}>
                {label}
                <NatureArrow nature={c.nature} stat={id} />
              </dt>
              <dd className={natureClass(c.nature, id)}>
                {id === "hp" ? `${c.hp} / ${c.maxhp}` : (c.stats?.[id] ?? "—")}
              </dd>
            </div>
          ))}
        </dl>
        <p className="small muted">{message}</p>
        {rewards?.length > 0 && (
          <ul className="catch-rewards rewards-chips">
            {rewards.map((r, i) => (
              <li key={i} style={{ "--i": i }}>
                {r.includes("Trainer EXP") ? (
                  <TrainerPortrait size={18} />
                ) : /Research point|research encounter permit|research reports/i.test(r) ? (
                  <Icon name="research" size={18} />
                ) : (
                  <Icon name="check" size={18} />
                )}
                <span className="reward-chip-text">
                  <CountText text={r} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {groups && (
          <div className="battle-reward-groups catch-groups">
            {!!groups.items?.length && (
              <section className="rewards-section">
                <h3>Items received</h3>
                <ul className="rewards-tiles">
                  {groups.items.map(({ id, name, amount }, i) => (
                    <li key={id} style={{ "--i": i }}>
                      <ItemIcon id={id} size={32} />
                      <span>{name}</span>
                      <strong className="reward-bubble">×<CountUp value={amount} duration={600} /></strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!groups.xp?.length && (
              <section className="rewards-section">
                <h3>Pokémon EXP received</h3>
                <ul className="xp-reward-list rewards-xp">
                  {groups.xp.map(({ mon, amount }, i) => (
                    <li key={mon.id} style={{ "--i": i }}>
                      <Sprite species={mon.species} shiny={mon.shiny} size={40} />
                      <span className="xp-mon-name">{mon.nickname || speciesLabel(mon.species)}</span>
                      <strong className="reward-bubble">+<CountUp value={amount} duration={800} /> EXP</strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        <button className="btn primary popup-done" onClick={onClose}>
          Done
        </button>
      </SwipePage>
    </div>
  );
}
