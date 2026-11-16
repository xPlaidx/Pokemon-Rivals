import { experienceNeeded } from "../shared/pokemon-growth.js";
import { ITEMS } from "../shared/items.js";
import { friendshipOf, friendshipMood } from "../shared/friendship.js";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { BackButton, SwipePage } from "./ui";
import descriptions from "./move-descriptions.json";
import GenderIcon from "./GenderIcon";
import { ItemIcon } from "./item-art";
import {
  catalog,
  evolutionCondition,
  speciesLabel,
} from "../shared/game-data.js";
import { Sprite, Icon } from "./art";
import { natureClass, NatureArrow, NatureLegend } from "./NatureMark";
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
  onHeldItem,
  onMoves,
  onNickname,
  editingNickname,
  onCloseNickname,
  busy,
}) {
  const [move, setMove] = useState(null);
  const friendship = friendshipOf(c);
  const inspect = (m) => setMove(m);
  return (
    <div className="pokemon-values pokemon-detail-values">
      <div className="values-hero">
        <Sprite species={c.species} shiny={c.shiny} size={132} />
        <div>
          <h2>
            {c.nickname || speciesLabel(c.species, true)}{" "}
            <GenderIcon gender={c.gender} />
          </h2>
          {c.nickname && (
            <p className="species-name">{speciesLabel(c.species, true)}</p>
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
      <div className="values-facts">
        {[
          // A traded Pokémon keeps its first trainer's name (c.ot).
          ["Trainer", c.ot || owner],
          ["Nature", c.nature],
          ["Ability", c.ability],
          // Pokérus (Emerald): shown while infected and after; either way it doubles the EVs it gains.
          ...(c.pokerus
            ? [
                [
                  "Pokérus",
                  Date.now() < c.pokerus.until
                    ? "Infected · double EVs"
                    : "Cured · still double EVs",
                ],
              ]
            : []),
          ...(!onHeldItem
            ? [["Held item", ITEMS[c.heldItem]?.name || "None"]]
            : []),
          [
            "Experience",
            c.level === 100 ? "Max level" : `${c.xp} / ${experienceNeeded(c)}`,
          ],
          ["Height", `${c.height} m`],
          ["Weight", `${c.weight} kg`],
        ].map(([label, value]) => (
          <span className="values-pill" key={label} aria-label={`${label}: ${value}`}>
            <small>{label}</small>
            <b>{value}</b>
          </span>
        ))}
      </div>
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
              aria-label={`Held item: ${ITEMS[c.heldItem]?.name || "None"}`}
            >
              {c.heldItem ? (
                <ItemIcon id={c.heldItem} size={36} />
              ) : (
                <Icon name="bag" size={28} />
              )}
              <span>
                <strong>
                  {c.heldItem
                    ? ITEMS[c.heldItem]?.name || "Held Item"
                    : "Held Item"}
                </strong>
              </span>
              <Icon name="chevron" />
            </button>
          )}
        </div>
      )}
      <h3>Stats</h3>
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
      <div className="learned-moves">
        {c.moves?.map((m) => (
          <button
            type="button"
            className="detail-move-row"
            key={m.id}
            onClick={() => inspect(m)}
          >
            <strong>{m.name}</strong>
            <span>
              {[
                m.type,
                m.category,
                m.power ? `${m.power} power` : null,
                m.accuracy === true ? "Always hits" : `${m.accuracy}% accuracy`,
                `${m.pp} base PP`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </button>
        ))}
      </div>
      {c.referenceData && (
        <>
          <h3>Evolution requirements</h3>
          <div className="learned-moves">
            {c.referenceData.evolutions.length ? (
              c.referenceData.evolutions.map((e) => (
                <div key={e.target}>
                  <strong>{e.target}</strong>
                  <span>
                    {evolutionCondition(e)}
                    {!e.inRoster
                      ? " · Beyond the current roster"
                      : e.method === "level" && Number(e.parameter) > 100
                        ? " · Above the current level cap"
                        : ""}
                  </span>
                </div>
              ))
            ) : (
              <p>No further evolution in Gen III.</p>
            )}
          </div>
          <details className="species-learnset">
            <summary>Level-Up Learnset</summary>
            <div className="learned-moves">
              {c.referenceData.levelUp.map((m, i) => (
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
          <p className="muted small">
            Reference:{" "}
            <a
              href={c.referenceData.reference}
              target="_blank"
              rel="noreferrer"
            >
              Pokémon Database
            </a>{" "}
            ·{" "}
            <a
              href={c.referenceData.learnsetReference}
              target="_blank"
              rel="noreferrer"
            >
              Gen III moves
            </a>
          </p>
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
              <h2>{move.name}</h2>
              <span className={`type ${move.type.toLowerCase()}`}>
                {move.type}
              </span>
              {descriptions[move.id] && <p>{descriptions[move.id]}</p>}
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
                  ["Base PP", move.pp],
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
