import FamilyCandy from "./FamilyCandy";
import BuildAdvice from "./BuildAdvice";
import DexLinks from "./DexLinks";
import { MoveCategoryNote } from "./MoveCategory";
import EggMark from "./EggMark";
import MoveCardContent from "./MoveCardContent";
import { currentMoves } from "./current-moves";
import { EggMoveMark, eggMoveIds } from "./MoveManager";
import { experienceNeeded } from "../shared/pokemon-growth.js";
import { machineMoves } from "../shared/mart.js";
import { ITEMS } from "../shared/items.js";
import { friendshipOf, friendshipMood } from "../shared/friendship.js";
import { caughtRegion } from "../shared/caught-region.js";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { BackButton, SwipePage } from "./ui";
import descriptions from "./move-descriptions.json";
import abilityText from "./ability-descriptions.json";
import GenderIcon from "./GenderIcon";
import { ItemIcon } from "./item-art";
import {
  catalog,
  evolutionCondition,
  evolutionLive,
  speciesLabel,
  speciesData,
} from "../shared/game-data.js";
import { Sprite, Icon, ShinyMark } from "./art";
import { natureClass, NatureArrow, NatureLegend } from "./NatureMark";
import { speciesWithForm } from "../shared/forms.js";
const labels = {
  hp: "HP",
  atk: "Attack",
  def: "Defense",
  spa: "Sp. Attack",
  spd: "Sp. Defense",
  spe: "Speed",
};
export function PokemonValues({
  pokemon: c,
  owner,
  actions,
  candyCount = 0,
  onCandies,
  onHeldItem,
  onMoves,
  onNickname,
  editingNickname,
  onCloseNickname,
  onEditNickname,
  busy,
  caughtSpecies,
  buildPlayer,
  onSaveCurrentBuild,
  aiBuildEnabled,
  onAskGemini,
}) {
  const [move, setMove] = useState(null);
  const [abilityOpen, setAbilityOpen] = useState(false);
  const friendship = friendshipOf(c);
  // Lean battle responses omit this static catalog, which is already bundled.
  const reference = c.referenceData ?? speciesData(c.species, c.form);
  const unlockedTMs = buildPlayer ? machineMoves(buildPlayer, c, new Set(), { tmsOnly: true }) : [];
  const inspect = (m) => setMove(m);
  const hearts = (
    <div
      className="friendship-hearts"
      role="img"
      aria-label={`Friendship ${friendship} of 255. ${friendshipMood(friendship)}`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span className="friendship-heart" key={i} aria-hidden="true">
          <Icon name="heart" size={18} />
          <span
            style={{
              width: `${Math.min(100, Math.max(0, ((friendship / 255) * 5 - i) * 100))}%`,
            }}
          >
            <Icon name="heart" size={18} />
          </span>
        </span>
      ))}
    </div>
  );
  const pokerusActive = c.pokerus && Date.now() < c.pokerus.until;
  return (
    <div className="pokemon-values pokemon-detail-values">
      <div className="values-hero">
        <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={132} />
        <div>
          <h2>
            {onEditNickname ? (
              <button
                type="button"
                className="name-edit"
                aria-label={`${c.nickname || speciesLabel(c.species, true)}: change nickname`}
                aria-expanded={!!editingNickname}
                onClick={onEditNickname}
              >
                {c.nickname || speciesLabel(c.species, true)}
              </button>
            ) : (
              c.nickname || speciesLabel(c.species, true)
            )}{" "}
            <span className="pokemon-identity-marks">
              <GenderIcon gender={c.gender} />{c.hatched && <EggMark />}
              {c.shiny && <ShinyMark title="Shiny Pokémon" />}
              {c.pokerus && (
                <svg
                  className="pokerus-symbol"
                  role="img"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-label={
                    pokerusActive
                      ? "Pokérus: infected, double EVs"
                      : "Pokérus: cured, still double EVs"
                  }
                >
                  <title>
                    {pokerusActive
                      ? "Pokérus: infected, double EVs"
                      : "Pokérus: cured, still double EVs"}
                  </title>
                  <circle
                    cx="12"
                    cy="12"
                    r="5"
                    fill="currentColor"
                    stroke="none"
                  />
                  <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
                </svg>
              )}
            </span>
          </h2>
          {c.nickname && (
            <p className="species-name">{speciesWithForm(speciesLabel(c.species, true), c.form)}</p>
          )}
          <p>
            #{String(c.number).padStart(3, "0")} · Level {c.level} / 100
          </p>
          <div className="type-list">
            {c.types.map((t) => (
              <span className={`type ${t.toLowerCase()}`} key={t}>
                {t}
              </span>
            ))}
          </div>
        </div>
        {actions && <div className="pokemon-hero-actions">{actions}</div>}
      </div>
      {onNickname && editingNickname && (
        <div className="nickname-control">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await onNickname(new FormData(e.currentTarget).get("nickname"))
              )
                onCloseNickname();
            }}
          >
            <label>
              Nickname
              <input
                autoFocus
                name="nickname"
                defaultValue={c.nickname || ""}
                maxLength={12}
                placeholder={speciesLabel(c.species, true)}
              />
            </label>
            <button className="btn secondary" disabled={busy}>
              Save
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={onCloseNickname}
            >
              Cancel
            </button>
            <small>Leave blank to use {speciesLabel(c.species, true)}.</small>
          </form>
        </div>
      )}
      <dl className="pokemon-detail-facts">
        {[
          ["Nature", c.nature],
          ["Ability", c.ability],
          [
            "Experience",
            c.level === 100 ? "Max level" : `${c.xp} / ${experienceNeeded(c)}`,
          ],
          // A traded Pokémon keeps its first trainer's name (c.ot).
          ["Trainer", c.ot || owner],
          ["Friendship", hearts],
          ...(c.species === "Feebas"
            ? [["Beauty", `${c.beauty || 0}/255`]]
            : []),
          ["Caught in", caughtRegion(c).replace(/^./, (x) => x.toUpperCase())],
          ...(!onHeldItem
            ? [["Held item", ITEMS[c.heldItem]?.name || "None"]]
            : []),
        ].map(([label, value]) => (
          <div
            key={label}
            data-fact={label}
          >
            <dt>{label}</dt>
            <dd>{label === "Ability" && abilityText[value] ? (
              <button type="button" className="ability-info-button" aria-label={`Read about ${value}`} aria-haspopup="dialog" onClick={() => setAbilityOpen(true)}>{value}</button>
            ) : value}</dd>
          </div>
        ))}
      </dl>
      {abilityOpen &&
        createPortal(
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setAbilityOpen(false)}>
            <SwipePage back={() => setAbilityOpen(false)} className="panel modal ability-popup" role="dialog" aria-modal="true" aria-label={`${c.ability} ability`}>
              <span className="eyebrow">ABILITY</span>
              <h2>{c.ability}</h2>
              <p>{abilityText[c.ability]}</p>
              <button type="button" className="btn primary" autoFocus onClick={() => setAbilityOpen(false)}>
                Got it
              </button>
            </SwipePage>
          </div>,
          document.body,
        )}
      {(onHeldItem || onMoves) && (
        <div className="detail-links">
          {onMoves && (
            <button
              className="panel held-item-link moves-link"
              onClick={onMoves}
              aria-label="Moves"
            >
              <Icon name="battle" size={28} />
              <span>
                <strong>Moves</strong>
              </span>
              {c.pendingMoves?.length > 0 && (
                <span
                  className="card-new-dot"
                  role="status"
                  aria-label="Wants to learn a move"
                />
              )}
              <Icon name="chevron" />
            </button>
          )}
          {onHeldItem && (
            <button
              className="panel held-item-link"
              onClick={onHeldItem}
              aria-label={c.heldItem ? ITEMS[c.heldItem]?.name || c.heldItem : "Item"}
            >
              {c.heldItem ? (
                <ItemIcon id={c.heldItem} size={36} />
              ) : (
                <Icon name="bag" size={28} />
              )}
              <span>
                <strong>
                  {c.heldItem ? ITEMS[c.heldItem]?.name || c.heldItem : "Item"}
                </strong>
              </span>
              <Icon name="chevron" />
            </button>
          )}
        </div>
      )}
      <div className="pokemon-stats-heading">
        <h3>Stats</h3>
        {onCandies && (
          <button type="button" className="btn secondary pokemon-candies-button" onClick={onCandies} aria-haspopup="dialog">
            <FamilyCandy species={c.species} size={24} />
            <span>Candies</span>
            <strong>{candyCount.toLocaleString()}</strong>
          </button>
        )}
      </div>
      <div className="stats-scroll">
        <table>
          <caption>
            Level stats, species base stats, individual values and effort values
          </caption>
          <thead>
            <tr>
              <th>Stat</th>
              <th>Value</th>
              <th>Base</th>
              <th>IV</th>
              <th>EV</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(labels).map(([id, label]) => (
              <tr key={id}>
                <th className={natureClass(c.nature, id)}>
                  {label}
                  <NatureArrow nature={c.nature} stat={id} />
                </th>
                <td className={natureClass(c.nature, id)}>
                  {c.stats?.[id] ?? "—"}
                </td>
                <td>{c.baseStats?.[id] ?? "—"}</td>
                <td>{c.ivs?.[id] ?? "—"}</td>
                <td>{c.evs?.[id] ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NatureLegend nature={c.nature} labels={labels} />
      <h3>Moves</h3>
      <div className="learned-moves detail-current-moves">
        {currentMoves(c).map((m) => (
          <button
            type="button"
            className="detail-move-row move-card-surface"
            key={m.id}
            onClick={() => inspect(m)}
          >
            <MoveCardContent move={m} badge={eggMoveIds(c).has(m.id) ? <EggMoveMark /> : null} />
            <span className="move-card-info" aria-hidden="true"><Icon name="info" size={22} /></span>
          </button>
        ))}
      </div>
      {reference && (
        <>
          <h3>Evolution requirements</h3>
          <div className="learned-moves">
            {reference.evolutions.length ? (
              reference.evolutions.map((e) => (
                <div className="evolution-requirement" key={e.target}>
                  <div className="evolution-target">
                    {evolutionLive(e) && <Sprite species={e.target} shiny={!!c.shiny} size={40} />}
                    <strong>{e.target}</strong>
                    {caughtSpecies && (() => {
                      const registered = caughtSpecies.includes(speciesData(e.target)?.id);
                      const label = registered ? `${e.target} is registered in your Pokédex` : `${e.target} is not registered yet`;
                      return (
                        <span className={`evolution-registered${registered ? " is-registered" : ""}`} role="img" aria-label={label} title={label}>
                          <Icon name="ball" size={18} />
                        </span>
                      );
                    })()}
                  </div>
                  <span className="evolution-condition">
                    {evolutionCondition(e)}
                    {!evolutionLive(e)
                      ? " · Beyond the current roster"
                      : e.method === "level" && Number(e.parameter) > 100
                        ? " · Above the current level cap"
                        : ""}
                  </span>
                </div>
              ))
            ) : (
              <p>No further evolution yet.</p>
            )}
          </div>
          <details className="species-learnset">
            <summary>Level-Up Learnset</summary>
            <div className="learned-moves">
              {reference.levelUp.map((m, i) => (
                <button
                  type="button"
                  className="detail-move-row"
                  key={i}
                  onClick={() => inspect(catalog.moves[m.move])}
                >
                  <strong>{catalog.moves[m.move].name}</strong>
                  <span>
                    Level {m.level}
                    {m.level > 100 ? " · Above the current level cap" : ""}
                  </span>
                </button>
              ))}
            </div>
          </details>
          {unlockedTMs.length > 0 && (
            <details className="species-learnset">
              <summary>Unlocked TM Learnset</summary>
              <div className="learned-moves">
                {unlockedTMs.map(({ id, item }) => (
                  <button type="button" className="detail-move-row" key={id} onClick={() => inspect(catalog.moves[id])}>
                    <strong>{catalog.moves[id].name}</strong>
                    <span>{item.toUpperCase()} · Reusable</span>
                  </button>
                ))}
              </div>
            </details>
          )}
          <BuildAdvice pokemon={c} buildPlayer={buildPlayer} busy={busy} onSaveCurrentBuild={onSaveCurrentBuild} aiBuildEnabled={aiBuildEnabled} onAskGemini={onAskGemini} />
          <DexLinks species={c.species} />
        </>
      )}
      {move &&
        createPortal(
          <div className="move-info-backdrop" onClick={() => setMove(null)}>
            <SwipePage
              back={() => setMove(null)}
              role="dialog"
              aria-modal="true"
              aria-label={`${move.name} move details`}
              className="panel move-info"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === "Escape") setMove(null);
              }}
            >
              <BackButton
                label="Close move details"
                onClick={() => setMove(null)}
              />
              <h2>{move.name}{eggMoveIds(c).has(move.id) && <EggMoveMark />}</h2>
              <span className={`type ${move.type.toLowerCase()}`}>
                {move.type}
              </span>
              {descriptions[move.id] && <p>{descriptions[move.id]}</p>}
              <MoveCategoryNote move={move} />
              <dl className="values-facts">
                {[
                  ["Category", move.category],
                  ["Power", move.power || "—"],
                  [
                    "Accuracy",
                    move.accuracy === true
                      ? "Always hits"
                      : `${move.accuracy}%`,
                  ],
                  move.currentPP != null ? ["PP", `${move.currentPP} / ${move.maxPP ?? move.pp}`] : ["Base PP", move.pp],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </SwipePage>
          </div>,
          document.body,
        )}
    </div>
  );
}
