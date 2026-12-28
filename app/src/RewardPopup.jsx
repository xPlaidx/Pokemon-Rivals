import { daycareIds } from "../shared/daycare.js";
import {
  experienceNeeded,
  experienceProgress,
  totalExperience,
} from "../shared/pokemon-growth.js";
import { speciesLabel } from "../shared/game-data.js";
import { familyCandyLabel } from "../shared/catch-candy.js";
import React, { useEffect, useRef } from "react";
import { ITEMS } from "../shared/items.js";
import { INCUBATOR_GRADES } from "../shared/eggs.js";
import { ItemIcon } from "./item-art";
import { Icon, Sprite, TrainerPortrait } from "./art";
import { SwipePage } from "./ui";
import { RewardChipItems } from "./reward-chips";
import { Celebrate, CountText, CountUp } from "./premium";
import { battleRegionFor, capInRegion } from "../shared/level-scale.js";
import { natureClass, NatureArrow } from "./NatureMark";
export function rewardDetails(
  before,
  after,
  { omitBattleGroups = false, omitFamilyCandy = false } = {},
) {
  const rows = [];
  for (const [key, name] of [
    ["balls", "Poké Balls"],
    ["great", "Great Balls"],
    ["ultra", "Ultra Balls"],
    ["master", "Master Balls"],
    ["tickets", "Tickets"],
    ["research", "Research points"],
  ]) {
    if (omitBattleGroups && ["balls", "great", "ultra", "master"].includes(key))
      continue;
    const n = (after[key] || 0) - (before[key] || 0);
    if (n > 0) rows.push(`+${n} ${name}`);
  }
  for (const [family, total] of Object.entries(omitFamilyCandy ? {} : after.pokemonCandies || {})) {
    const n = total - (before.pokemonCandies?.[family] || 0);
    if (n > 0) rows.push(`+${n} ${familyCandyLabel(family)}`);
  }
  // Eggs and Oak's egg perks.
  const had = new Set((before.eggs?.list || []).map((e) => e.id));
  for (const e of after.eggs?.list || [])
    if (!had.has(e.id))
      rows.push(`${e.tier[0].toUpperCase() + e.tier.slice(1)} egg`);
  if ((after.eggs?.luck || 0) > (before.eggs?.luck || 0))
    rows.push(`Better egg odds`);
  if ((after.eggs?.incubator || 0) > (before.eggs?.incubator || 0)) {
    const g = INCUBATOR_GRADES[after.eggs.incubator];
    rows.push(
      `${g.name} incubators: eggs hatch ${g.speed >= 2 ? "twice as fast" : `${Math.round((g.speed - 1) * 100)}% faster`}`,
    );
  }
  const cash = (after.money || 0) - (before.money || 0);
  if (cash > 0) rows.push(`+₽${cash.toLocaleString("en-US")}`);
  const tx = (after.trainer?.xp || 0) - (before.trainer?.xp || 0);
  if (tx > 0) rows.push(`+${tx} Trainer EXP`);
  if (!omitBattleGroups) {
    const groups = battleRewardGroups(before, after);
    rows.push(
      ...groups.xp.map(
        ({ mon, amount }) =>
          `${mon.nickname || speciesLabel(mon.species)}: +${amount} EXP`,
      ),
    );
    rows.push(
      ...groups.items
        .filter(
          ({ id }) =>
            !["basic", "great", "ultra", "master", "candy"].includes(id),
        )
        .map(({ name, amount }) => `${name} ×${amount}`),
    );
  }
  return rows;
}
export function battleRewardGroups(before, after, finisherId = null) {
  const xp = [];
  const beforeById = new Map((before.party || []).map((mon) => [mon.id, mon]));
  // Pokémon at the Day Care earn EXP over time, not from battles, so they never belong in a battle or hunt summary.
  const boarded = new Set([...daycareIds(before), ...daycareIds(after)]);
  for (const mon of after.party || []) {
    const old = beforeById.get(mon.id);
    if (!old || boarded.has(mon.id)) continue;
    const progress =
      mon.species === old.species
        ? mon.xp
        : Math.round(
            (experienceProgress(mon) / 100) *
              experienceNeeded({ species: old.species, level: mon.level }),
          );
    const amount =
      totalExperience(old.species, mon.level) -
      totalExperience(old.species, old.level) +
      progress -
      old.xp;
    if (amount > 0) xp.push({ mon, amount });
  }
  const items = [
    ...[
      ["basic", "balls", "Poké Ball"],
      ["great", "great", "Great Ball"],
      ["ultra", "ultra", "Ultra Ball"],
      ["master", "master", "Master Ball"],
    ].map(([id, field, name]) => ({
      id,
      name,
      amount: (after[field] || 0) - (before[field] || 0),
    })),
    ...Object.entries(after.items || {}).map(([id, amount]) => ({
      id,
      name: ITEMS[id]?.name || id,
      amount: amount - (before.items?.[id] || 0),
    })),
  ].filter(({ amount }) => amount > 0);
  // Team Pokémon stuck at the badge level cap (they earn no EXP until the next badge).
  // One that just levelled up to the cap shows its level-up, not this note; it only names the ones that were already capped.
  const cap = capInRegion(before, battleRegionFor(before));
  const capped = cap >= 100 ? [] : (after.party || []).filter((mon) => {
    const old = before.party?.find((c) => c.id === mon.id);
    return (
      mon.level >= cap &&
      (!old || old.level >= cap) &&
      (!after.teamIds || after.teamIds.includes(mon.id))
    );
  });
  // EXP Share gives everyone a cut, so the result names only the Pokémon that
  // was out when the battle ended; the rest are covered by one line.
  const finisher = finisherId
    ? xp.find((x) => x.mon.id === finisherId) || null
    : null;
  const shared = xp.some((x) => x.mon.id !== finisherId);
  return { xp, items, capped, finisher, shared };
}
export function CappedNote({ capped }) {
  if (!capped?.length) return null;
  const names = capped
    .slice(0, 3)
    .map((m) => m.nickname || speciesLabel(m.species));
  return (
    <p className="rewards-none level-cap-note">
      Level cap reached: {names.join(", ")}
      {capped.length > 3 ? ` and ${capped.length - 3} more` : ""} can't earn EXP in this region at their current level.
    </p>
  );
}
export function battleGrowth(before, after) {
  const beforeById = new Map(before.party.map((mon) => [mon.id, mon]));
  const stats = after.party.flatMap((mon) => {
    const old = beforeById.get(mon.id);
    return old &&
      (mon.level > old.level ||
        Object.keys(mon.stats || {}).some(
          (key) => mon.stats[key] !== old.stats?.[key],
        ))
      ? [{ before: old, after: mon }]
      : [];
  });
  return {
    before,
    after,
    stats,
    animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
const STAT_LABELS = {
  hp: "Max HP",
  atk: "Attack",
  def: "Defense",
  spa: "Sp. Atk",
  spd: "Sp. Def",
  spe: "Speed",
};
// All six stats of a Pokémon that grew: the change and the new value.
export function StatGrowth({ before, after }) {
  return (
    <dl className="stat-growth">
      {Object.entries(STAT_LABELS).map(([id, label]) => (
        <div key={id}>
          <dt className={natureClass(after.nature, id)}>
            {label}
            <NatureArrow nature={after.nature} stat={id} />
          </dt>
          <dd>
            {/* A stat that did not grow shows no pill, but keeps its column. */}
            <strong
              className="reward-bubble"
              style={
                (after.stats?.[id] || 0) === (before.stats?.[id] || 0)
                  ? { visibility: "hidden" }
                  : undefined
              }
            >
              {new Intl.NumberFormat(undefined, {
                signDisplay: "exceptZero",
              }).format((after.stats?.[id] || 0) - (before.stats?.[id] || 0))}
            </strong>
          </dd>
          <dd className={natureClass(after.nature, id)}>{after.stats?.[id]}</dd>
        </div>
      ))}
    </dl>
  );
}
export function cardPokemonIds(groups, stats) {
  return [
    ...(groups?.finisher ? [groups.finisher.mon.id] : []),
    ...(stats || []).map((s) => s.after.id),
  ].filter((id, i, all) => all.indexOf(id) === i);
}
// The Pokémon part of the single battle result card: the Pokémon that ended
// the battle with its EXP, one line for everyone else, and a row (with all six
// stats, anything learned, and the four-move question) for each that grew.
export function PartyResults({ groups, stats, finisherId }) {
  const grown = new Map((stats || []).map((s) => [s.after.id, s]));
  const ids = cardPokemonIds(groups, stats);
  const [open, setOpen] = React.useState(
    () => new Set(ids.filter((id) => grown.has(id)).slice(0, 1)),
  );
  const toggle = (id) =>
    setOpen((o) => {
      const n = new Set(o);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const entries = ids.map((id) => {
    const g = grown.get(id),
      x = groups.xp.find((e) => e.mon.id === id);
    return { id, g, mon: g?.after || x?.mon, xp: id === finisherId ? x : null };
  });
  return (
    <section className="rewards-section party-results">
      <h3>Pokémon</h3>
      {entries.length === 0 && !groups.shared && (
        <p className="rewards-none">No EXP this time</p>
      )}
      <ul className="party-result-list">
        {entries.map(({ id, g, mon, xp }) => {
          const expanded = open.has(id);
          return (
            <li key={id} className="party-result-row">
              <div className="party-result-top">
                <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={40} />
                <span className="xp-mon-name">
                  {mon.nickname || speciesLabel(mon.species)}
                </span>
                {xp && (
                  <strong className="reward-bubble">
                    +<CountUp value={xp.amount} duration={800} /> EXP
                  </strong>
                )}
                {g && (
                  <button
                    className="party-result-toggle"
                    aria-expanded={expanded}
                    aria-label={`${mon.nickname || speciesLabel(mon.species)} stat growth`}
                    onClick={() => toggle(id)}
                  >
                    Lv. {g.before.level} → {g.after.level}
                    <Icon name={expanded ? "up" : "down"} size={16} />
                  </button>
                )}
              </div>
              {g && expanded && (
                <StatGrowth before={g.before} after={g.after} />
              )}
            </li>
          );
        })}
      </ul>
      {groups.shared && (
        <p className="party-result-shared">Your Pokémon gained EXP!</p>
      )}
      <CappedNote capped={groups.capped} />
    </section>
  );
}
export function BattleLevelStats({ stats }) {
  return (
    <>
      {stats?.map(({ before, after }, i) => (
        <React.Fragment key={after.id}>
          {i > 0 && <hr className="level-stats-divider" />}
          <section className="battle-level-stats panel battle-rewards-card level-up-card">
            {i === 0 && <Celebrate kind="levelup" />}
            <header className="rewards-hero level-stats-header">
              <Sprite species={after.species} form={after.form} gender={after.gender} shiny={after.shiny} size={56} />
              <div>
                <h3>{after.nickname || speciesLabel(after.species)}</h3>
                <small>
                  Level up! Lv. {before.level} → Lv. {after.level}
                </small>
              </div>
            </header>
            <h4 className="level-stats-title">Stat growth</h4>
            <StatGrowth before={before} after={after} />
          </section>
        </React.Fragment>
      ))}
    </>
  );
}
export default function RewardPopup({ reward, onClose }) {
  const node = useRef();
  const headerIcon = /ticket pouch|ticket capacity/i.test(reward.title) ? "ticket" : /\b(?:Old|Good|Super) Rod\b/i.test(reward.title)
    ? "fishing"
    : reward.title.startsWith("Battle ")
      ? "battle"
      : /research/i.test(reward.title)
        ? "research"
        : /shiny|charm/i.test(reward.title)
          ? "shiny"
          : "gift";
  useEffect(() => {
    const prior = document.activeElement;
    node.current?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        e.preventDefault();
        const controls = [...(node.current?.querySelectorAll("button, [tabindex='0']") || [])];
        if (!controls.length) return;
        const i = controls.indexOf(document.activeElement);
        controls[(i + (e.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (prior?.isConnected) prior.focus();
    };
  }, []);
  return (
    <div
      className="reward-backdrop modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <SwipePage
        back={onClose}
        forwardedRef={node}
        className={`panel modal reward-popup ${reward.title.startsWith("Battle ") ? "battle-result-popup" : ""}`}
        data-popup-layout="framed"
        role="dialog"
        aria-modal="true"
        aria-label={reward.item ? "Supplies exchanged" : "Rewards received"}
      >
        <Celebrate kind={reward.item ? "success" : "reward"} />
        <header>
          {reward.item ? (
            <span className="reward-item-icon">
              <ItemIcon id={reward.item} size={34} />
              <i className="reward-check" aria-hidden="true">
                <Icon name="check" size={12} />
              </i>
            </span>
          ) : reward.sprites?.[0]?.image ? (
            <img
              src={`${import.meta.env.BASE_URL}emerald/${reward.sprites[0].image}`}
              alt=""
              width="36"
              height="36"
            />
          ) : reward.sprites?.length ? (
            <Sprite
              species={reward.sprites[0].species}
              shiny={reward.sprites[0].shiny}
              size={36}
            />
          ) : (
            <Icon name={headerIcon} data-reward-icon={headerIcon} size={30} />
          )}
          <h2>{reward.title}</h2>
          <button
            className="icon-button"
            aria-label="Close rewards"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        {!reward.item && <div className="framed-popup-body" tabIndex={0} role="region" aria-label="Reward details">
          <section className="battle-rewards-card reward-popup-card">
            {(!!reward.details.length || !!reward.candy?.length) && (
              <ul className="battle-inline-reward-list rewards-chips">
                <RewardChipItems lines={reward.details} />
                {reward.candy?.map(({ species, amount }) => (
                  <li key={`candy:${species}`}>
                    <Sprite species={species} size={28} />
                    <span className="reward-chip-text">{speciesLabel(species)} Candy ×{amount}</span>
                  </li>
                ))}
              </ul>
            )}
            {reward.groups && (
              <div className="battle-reward-groups">
                {!!reward.groups.items.length && (
                  <section className="rewards-section">
                    <h3>Items received</h3>
                    <ul className="rewards-tiles">
                      {reward.groups.items.map(({ id, name, amount }, i) => (
                        <li key={id} style={{ "--i": i }}>
                          <ItemIcon id={id} size={32} />
                          <span>{name}</span>
                          <strong className="reward-bubble">
                            ×<CountUp value={amount} duration={600} />
                          </strong>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {!!reward.groups.xp.length && (
                  <section className="rewards-section">
                    <h3>Pokémon EXP received</h3>
                    <ul className="xp-reward-list rewards-xp">
                      {reward.groups.xp.map(({ mon, amount }, i) => (
                        <li key={mon.id} style={{ "--i": i }}>
                          <Sprite
                            species={mon.species} form={mon.form} gender={mon.gender}
                            shiny={mon.shiny}
                            size={40}
                          />
                          <span className="xp-mon-name">
                            {mon.nickname || speciesLabel(mon.species)}
                          </span>
                          <strong className="reward-bubble">
                            +<CountUp value={amount} duration={800} /> EXP
                          </strong>
                        </li>
                      ))}
                    </ul>
                    <CappedNote capped={reward.groups.capped} />
                  </section>
                )}
                {reward.title.startsWith("Battle ") && !reward.groups.xp.length && !!reward.groups.capped?.length && (
                  <section className="rewards-section">
                    <h3>Pokémon EXP received</h3>
                    <CappedNote capped={reward.groups.capped} />
                  </section>
                )}
              </div>
            )}
          </section>
        </div>}
        <footer className="framed-popup-footer">
          <button type="button" className="btn primary" onClick={onClose}>Done</button>
        </footer>
      </SwipePage>
    </div>
  );
}
