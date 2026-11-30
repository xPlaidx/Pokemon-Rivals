import { EggGlyph } from "./EggMark";
import { MoveCategoryNote } from "./MoveCategory";
import { currentMoves } from "./current-moves";
import MoveCardContent from "./MoveCardContent";
import MoveCategory, { MoveStats } from "./MoveCategory";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { catalog, speciesData, speciesLabel } from "../shared/game-data.js";
import { AppSelect, SwipePage } from "./ui";
import { FitSprite, Icon } from "./art";
import { eggMovesOf, baseSpeciesOf } from "../shared/eggs.js";
import descriptions from "./move-descriptions.json";
import { holdTip } from "./Tips";

export const EggMoveMark = () => <span className="egg-move-icon" role="img" aria-label="Egg move" title="Egg move"><EggGlyph size={14} solid /></span>;
export const eggMoveIds = (c) => new Set(c.eggMoveIds || (c.hatched ? [...new Set([...(c.learnedMoveIds || []), ...(c.moveIds || [])])].filter(id => eggMovesOf(baseSpeciesOf(c.species)).includes(id)) : []));
const describe = (id) => {
  const t = descriptions[id];
  return !t || t === "No additional effect." ? "A straightforward attack with no extra effect." : t;
};

// The move details popup (type, category, power, accuracy, PP, priority and what it does).
function MoveInfoModal({ info, species, eggIds = new Set(), onClose }) {
  if (!info) return null;
  return createPortal(
    <div className="modal-backdrop moves-confirm-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} className="panel modal move-info" role="dialog" aria-modal="true" aria-label={`${info.name} details`}>
        <div className="panel-heading">
          <h3>{info.name}</h3>
          <button type="button" className="icon-button" aria-label="Close move details" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="move-info-tags">
          <span className={`type ${info.type.toLowerCase()}`}>{info.type}</span>
          <span className="move-info-cat">{info.category}</span>
          {eggIds.has(info.id) && (
            <span className="move-info-egg">
              <EggMoveMark /> Egg move
            </span>
          )}
        </div>
        <dl className="move-info-stats">
          <div><dt>Power</dt><dd>{info.power || "—"}</dd></div>
          <div><dt>Accuracy</dt><dd>{info.accuracy ? `${info.accuracy}%` : "—"}</dd></div>
          <div><dt>PP</dt><dd>{info.currentPP != null ? `${info.currentPP} / ${info.maxPP ?? info.pp}` : info.pp}</dd></div>
          <div><dt>Priority</dt><dd>{info.priority > 0 ? `+${info.priority}` : info.priority || "0"}</dd></div>
        </dl>
        <p className="move-info-text">{describe(info.id)}</p>
        <MoveCategoryNote move={info} />
        {eggIds.has(info.id) && species && (
          <p className="muted move-info-note">
            {species} can only learn this by hatching from an egg, so it can always relearn it here.
          </p>
        )}
      </SwipePage>
    </div>,
    document.body,
  );
}

export default function MoveManager({ pokemon, busy, pendingOnly, onChange, now }) {
  const [selected, setSelected] = useState("");
  const [replace, setReplace] = useState("");
  const [holdInfo, setHoldInfo] = useState(null);
  const eggIds = eggMoveIds(pokemon);
  const current = currentMoves(pokemon, now);
  const pending = pokemon.pendingMoves || [];
  const available = [
    ...new Set([
      ...pending,
      ...(pendingOnly
        ? []
        : [
            ...(pokemon.learnedMoveIds || []),
            ...speciesData(pokemon.species, pokemon.form)
              .levelUp.filter((m) => m.level <= pokemon.level)
              .map((m) => m.move),
          ]),
    ]),
  ].filter((id) => !current.some((m) => m.id === id));
  const move = pendingOnly
    ? available[0]
    : available.includes(selected)
      ? selected
      : "";
  const full = current.length >= 4;
  const info = move ? catalog.moves[move] : null;
  const detail = (m) => `${m.power ? `${m.power} power` : "Status move"} · ${m.pp} PP`;
  return (
    <>
      {pendingOnly ? (
        <p>
          {pokemon.nickname || speciesLabel(pokemon.species)} already knows four moves. Should
          it forget one to learn {info?.name}?
        </p>
      ) : (
        <>
          <h3 className="move-section">Moves it can learn</h3>
          {available.length === 0 && <p className="muted">No additional moves to learn right now.</p>}
          <div className="learned-moves move-pick" role="radiogroup" aria-label="Moves it can learn">
            {available.map((id) => {
              const m = catalog.moves[id];
              if (!m) return null;
              const chosen = move === id;
              return (
                <button
                  type="button"
                  key={id}
                  role="radio"
                  aria-checked={chosen}
                  className="move-option"
                  data-chosen={chosen}
                  {...holdTip(() => setHoldInfo(m))}
                  onClick={() => {
                    setSelected(chosen ? "" : id);
                    setReplace("");
                  }}
                >
                  <span className="move-main">
                    <strong>{m.name}{eggIds.has(m.id) && <EggMoveMark />} <MoveCategory category={m.category} size={18} /></strong>
                    <MoveStats move={m} />
                  </span>
                  <span className={`type ${m.type.toLowerCase()}`}>{m.type}</span>
                </button>
              );
            })}
          </div>
          <h3 className="move-section">Known moves</h3>
        </>
      )}
      {info && pendingOnly && (
        <div className="learned-moves move-pick">
          <div className="move-static" data-new="true" {...holdTip(() => setHoldInfo(info))}>
            <span className="move-main">
              <strong>
                {info.name}{eggIds.has(info.id) && <EggMoveMark />} <MoveCategory category={info.category} size={18} />
                <em className="move-new-tag">NEW</em>
              </strong>
              <MoveStats move={info} />
            </span>
            <span className={`type ${info.type.toLowerCase()}`}>{info.type}</span>
          </div>
        </div>
      )}
      {move && full && <p className="move-pick-hint">Tap the move it should forget. Hold a move to read what it does.</p>}
      <div className="learned-moves move-pick" role={move && full ? "radiogroup" : undefined}>
        {current.map((m) => {
          const chosen = full && move && replace === m.id;
          const inner = (
            <>
              <span className="move-main">
                <strong>{m.name}{eggIds.has(m.id) && <EggMoveMark />} <MoveCategory category={m.category} size={18} /></strong>
                <MoveStats move={m} />
              </span>
              <span className={`type ${m.type.toLowerCase()}`}>{m.type}</span>
            </>
          );
          return move && full ? (
            <button
              type="button"
              key={m.id}
              role="radio"
              aria-checked={chosen}
              className="move-option"
              data-chosen={chosen}
              {...holdTip(() => setHoldInfo(m))}
              onClick={() => setReplace(chosen ? "" : m.id)}
            >
              {inner}
            </button>
          ) : (
            <div key={m.id} {...holdTip(() => setHoldInfo(m))}>{inner}</div>
          );
        })}
      </div>
      {move && (
        <div className="move-actions">
          {pending.includes(move) && (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => onChange({ move, dismiss: true })}
            >
              Keep current moves
            </button>
          )}
          <button
            className="btn primary"
            disabled={busy || (full && !current.some((m) => m.id === replace))}
            onClick={() =>
              onChange({ move, replace: full ? replace : undefined })
            }
          >
            Learn {info?.name}
          </button>
        </div>
      )}
      <MoveInfoModal info={current.find((m) => m.id === holdInfo?.id) || holdInfo} species={pokemon.species} eggIds={eggIds} onClose={() => setHoldInfo(null)} />
    </>
  );
}

// The Moves popup on the Pokémon detail screen: its picture and name, the moves it knows in their own
// box, then the moves it can learn. Pick one to learn (green) and, if it knows four, one to forget (red);
// then Learn (in place of the X) asks for a confirmation.
export function MovesPanel({ pokemon, busy, onChange, onClose, now }) {
  const [learn, setLearn] = useState("");
  const [forget, setForget] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [info, setInfo] = useState(null);
  const eggIds = eggMoveIds(pokemon);
  const current = currentMoves(pokemon, now);
  const available = [
    ...new Set([
      ...(pokemon.pendingMoves || []),
      ...(pokemon.learnedMoveIds || []),
      ...speciesData(pokemon.species, pokemon.form)
        .levelUp.filter((m) => m.level <= pokemon.level)
        .map((m) => m.move),
    ]),
  ].filter((id) => !current.some((m) => m.id === id));
  const full = current.length >= 4;
  const learnMove = available.includes(learn) ? learn : "";
  const forgetMove = full && current.some((m) => m.id === forget) ? forget : "";
  const ready = !!learnMove && (!full || !!forgetMove);
  const name = pokemon.nickname || speciesLabel(pokemon.species);
  const label = (m) => <MoveCardContent move={m} badge={eggIds.has(m.id) ? <EggMoveMark /> : null} />;
  const infoButton = (m) => (
    <button type="button" className="move-info-btn" aria-label={`About ${m.name}`} onClick={() => setInfo(m)}>
      <Icon name="info" size={24} />
    </button>
  );
  const row = (m, key, props) => (
    <div className="move-row" key={key}>
      <button type="button" className="move-option" {...holdTip(() => setInfo(m))} {...props}>
        {label(m)}
      </button>
      {infoButton(m)}
    </div>
  );
  return (
    <>
      <div className="panel-heading moves-heading">
        <FitSprite species={pokemon.species} form={pokemon.form} gender={pokemon.gender} shiny={pokemon.shiny} size={52} pad={5} />
        <div className="moves-heading-copy">
          <h2 id="detail-title">Moves</h2>
          <strong>{name}</strong>
        </div>
        {ready ? (
          <button type="button" className="btn primary moves-learn" disabled={busy} onClick={() => setConfirm(true)}>
            Learn
          </button>
        ) : (
          <button type="button" className="icon-button" aria-label="Close moves" onClick={onClose}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <section className="moves-known" aria-label="Known moves">
        <h3 className="move-section">Known moves</h3>
        {full && learnMove && <p className="move-pick-hint">Tap the move it should forget. Hold a move to read what it does.</p>}
        <div className="learned-moves move-pick" role={full && learnMove ? "radiogroup" : undefined}>
          {current.map((m) =>
            full && learnMove ? (
              row(m, m.id, {
                role: "radio",
                "aria-checked": forgetMove === m.id,
                "data-tone": "forget",
                "data-chosen": forgetMove === m.id,
                onClick: () => setForget(forgetMove === m.id ? "" : m.id),
              })
            ) : (
              <div className="move-row" key={m.id}>
                <div className="move-static" {...holdTip(() => setInfo(m))}>
                  {label(m)}
                </div>
                {infoButton(m)}
              </div>
            ),
          )}
        </div>
      </section>
      <h3 className="move-section">Available moves</h3>
      {available.length === 0 && <p className="muted">No additional moves to learn right now.</p>}
      <div className="learned-moves move-pick" role="radiogroup" aria-label="Available moves">
        {available.map((id) => {
          const m = catalog.moves[id];
          if (!m) return null;
          return row(m, id, {
            role: "radio",
            "aria-checked": learnMove === id,
            "data-tone": "learn",
            "data-chosen": learnMove === id,
            onClick: () => {
              setLearn(learnMove === id ? "" : id);
              setForget("");
            },
          });
        })}
      </div>
      <MoveInfoModal info={current.find((m) => m.id === info?.id) || info} species={pokemon.species} eggIds={eggIds} onClose={() => setInfo(null)} />
      {confirm && createPortal(
        <div className="modal-backdrop moves-confirm-backdrop" onClick={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <SwipePage back={() => setConfirm(false)} className="panel modal moves-confirm" role="dialog" aria-modal="true" aria-label="Confirm">
            <h3>
              {forgetMove
                ? `Remove ${catalog.moves[forgetMove]?.name} to learn ${catalog.moves[learnMove]?.name}?`
                : `Learn ${catalog.moves[learnMove]?.name}?`}
            </h3>
            <div className="move-actions">
              <button type="button" className="btn secondary" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  setConfirm(false);
                  await onChange({ move: learnMove, replace: forgetMove || undefined });
                  setLearn("");
                  setForget("");
                }}
              >
                {forgetMove ? "Replace" : "Learn"}
              </button>
            </div>
          </SwipePage>
        </div>,
        document.body,
      )}
    </>
  );
}
