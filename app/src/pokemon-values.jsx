import { experienceNeeded } from "../shared/pokemon-growth.js";
import { ITEMS } from "../shared/items.js";
import { friendshipOf, friendshipMood } from "../shared/friendship.js";
import React from "react";
import GenderIcon from "./GenderIcon";
import { ItemIcon } from "./item-art";
import { catalog, evolutionCondition, speciesLabel } from "../shared/game-data.js";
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
  return (
    <div className="pokemon-values">
      <div className="values-hero">
        <Sprite species={c.species} shiny={c.shiny} size={132} />
        <div>
          <h2>
            {c.nickname || speciesLabel(c.species, true)} <GenderIcon gender={c.gender} />
          </h2>
          {c.nickname && <p className="species-name">{speciesLabel(c.species, true)}</p>}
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
      <dl className="values-facts">
        {[
          // A traded Pokémon keeps its first trainer's name (c.ot).
          ["Original trainer", c.ot || owner],
          ["Nature", c.nature],
          ["Ability", c.ability],
          // Pokérus (Emerald): shown while infected and after; either way it doubles the EVs it gains.
          ...(c.pokerus ? [["Pokérus", Date.now() < c.pokerus.until ? "Infected · double EVs" : "Cured · still double EVs"]] : []),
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
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {(() => {
        const f = friendshipOf(c);
        return (
          <section className="friendship-meter" aria-label={`Friendship ${f} of 255. ${friendshipMood(f)}`}>
            <div className="friendship-head">
              <strong>
                <Icon name="heart" size={16} /> Friendship
              </strong>
              <span>{f} / 255</span>
            </div>
            <i className="friendship-bar" aria-hidden="true">
              <s style={{ width: `${(100 * f) / 255}%` }} />
            </i>
            <small>{friendshipMood(f)}</small>
          </section>
        );
      })()}
      {(onHeldItem || onMoves) && (
        <div className="detail-links">
          {onMoves && (
            <button className="panel held-item-link moves-link" onClick={onMoves} aria-label="Moves">
              <Icon name="battle" size={28} />
              <span>
                <strong>Moves</strong>
              </span>
              {c.pendingMoves?.length > 0 && <span className="card-new-dot" role="status" aria-label="Wants to learn a move" />}
              <Icon name="chevron" />
            </button>
          )}
          {onHeldItem && (
            <button
              className="panel held-item-link"
              onClick={onHeldItem}
              aria-label={`Held item: ${ITEMS[c.heldItem]?.name || "None"}`}
            >
              {c.heldItem ? <ItemIcon id={c.heldItem} size={36} /> : <Icon name="bag" size={28} />}
              <span>
                <strong>{c.heldItem ? ITEMS[c.heldItem]?.name || "Held Item" : "Held Item"}</strong>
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
                <td className={natureClass(c.nature, id)}>{c.stats?.[id] ?? "—"}</td>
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
          <div key={m.id}>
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
          </div>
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
                <div key={i}>
                  <strong>{catalog.moves[m.move].name}</strong>
                  <span>
                    Level {m.level}
                    {m.level > 100 ? " · Above the current level cap" : ""}
                  </span>
                </div>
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
    </div>
  );
}
