import React, { useEffect, useRef, useState } from "react";
import { speciesLabel } from "../shared/game-data.js";
import { natureClass, NatureArrow } from "./NatureMark";
import { Sprite, Icon, TrainerPortrait, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { SwipePage } from "./ui";
import { RewardChipItems } from "./reward-chips";
import GenderIcon from "./GenderIcon";
import { Celebrate, CountText, CountUp } from "./premium";
export default function CatchSummary({
  pokemon: c,
  dexEntry,
  message,
  rewards,
  groups,
  onClose,
  onRename,
}) {
  const box = useRef(),
    spriteBox = useRef();
  // Tap the name to give it a nickname right here.
  const [nick, setNick] = useState(c.nickname || ""),
    [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false);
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
          <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={120} />
        </span>
        {editing ? (
          <form
            className="catch-rename"
            onSubmit={async (e) => {
              e.preventDefault();
              const value = String(new FormData(e.currentTarget).get("nickname") || "").trim();
              setSaving(true);
              const ok = await onRename(c.id, value);
              setSaving(false);
              if (ok) {
                setNick(value);
                setEditing(false);
              }
            }}
          >
            <input
              autoFocus
              name="nickname"
              defaultValue={nick}
              maxLength={12}
              placeholder={c.species}
              aria-label="Nickname"
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") setEditing(false);
              }}
            />
            <button className="btn primary" disabled={saving}>
              Save
            </button>
            <button type="button" className="btn ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <h2>
            {onRename && c.id ? (
              <button type="button" className="catch-name-button" aria-label={`Rename ${nick || c.species}`} onClick={() => setEditing(true)}>
                {nick || c.species}
                <Icon name="settings" size={14} />
              </button>
            ) : (
              nick || c.species
            )}
            <GenderIcon gender={c.gender} />
            {c.shiny && <ShinyMark />}
          </h2>
        )}
        <p className="catch-pills">
          <strong className="reward-bubble">Lv. {c.level}</strong>
          <strong className="reward-bubble">{c.nature || "Serious"} nature</strong>
        </p>
        {dexEntry && (
          <div className="catch-dex-registration">
            <Icon name="pokedex" size={22} />
            <span className="catch-dex-registration-label">
              <small>New Pokédex entry</small>
              <strong>No. {dexEntry.number} · {dexEntry.name}</strong>
            </span>
            <span className="catch-dex-registration-status">Registered</span>
          </div>
        )}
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
            <RewardChipItems lines={rewards} />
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
                      <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={40} />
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
