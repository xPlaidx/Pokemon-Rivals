import { PokerusMark } from "./PokerusMark";
import ActiveTraitDialog from "./ActiveTraitDialog.jsx";
import TrainedBuildPreview from "./TrainedBuildPreview.jsx";
import ActionReviewDialog from "./ActionReviewDialog.jsx";
import { availableBuildTraining, currentBuildTraining } from "../shared/build-training.js";
import {LegacyLink} from "./TrainerLegacy";
import FamilyCandy from "./FamilyCandy";
import BuildAdvice from "./BuildAdvice";
import EvolutionChecklist from "./EvolutionChecklist";
import DexLinks from "./DexLinks";
import { MoveCategoryNote } from "./MoveCategory";
import EggMark from "./EggMark";
import MoveCardContent from "./MoveCardContent";
import { currentMoves } from "./current-moves";
import { EggMoveMark, eggMoveIds } from "./MoveManager";
import { experienceNeeded } from "../shared/pokemon-growth.js";
import { unlockedTMMoves } from "../shared/mart.js";
import { ITEMS } from "../shared/items.js";
import { friendshipOf, friendshipMood } from "../shared/friendship.js";
import { caughtRegion } from "../shared/caught-region.js";
import React, { useId, useState } from "react";
import { createPortal } from "react-dom";
import { BackButton, SwipePage } from "./ui";
import descriptions from "./move-descriptions.json";
import abilityText from "./ability-descriptions.json";
import GenderIcon from "./GenderIcon";
import { ItemIcon } from "./item-art";
import {
  catalog,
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
function ActiveEVEditor({pokemon, onSave, busy, blocked}) {
  const titleId = useId();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const current = currentBuildTraining(pokemon);
  const changed = draft && Object.keys(current.evs).some(k => draft.evs[k] !== current.evs[k]);
  const disabled = busy || blocked || saving;
  const close = () => { if (!saving) setDraft(null); };
  return <>
    <button className="btn secondary pokemon-ev-spread-button" type="button" disabled={disabled}
      aria-haspopup="dialog" aria-expanded={!!draft} onClick={() => setDraft(current)}>EV Spread</button>
    {draft && <ActionReviewDialog className="active-ev-popup" titleId={titleId} busy={saving} onDismiss={close}>
      <div className="active-ev-title">
        <h2 id={titleId}>EV Spread</h2>
        <button type="button" className="btn icon secondary" aria-label="Close EV Spread" disabled={saving} onClick={close}><Icon name="close" size={20}/></button>
      </div>
      <TrainedBuildPreview mon={pokemon} value={draft} onChange={setDraft} compact active />
      <div className="active-ev-actions action-review-row">
        <button type="button" data-review-cancel className="btn secondary" disabled={saving} onClick={close}>Cancel</button>
        <button type="button" className="btn primary" disabled={disabled || !changed} onClick={async () => {
          setSaving(true);
          try { if (await onSave(draft.evs)) setDraft(null); }
          finally { setSaving(false); }
        }}>Save active EVs</button>
      </div>
    </ActionReviewDialog>}
  </>;
}

// Shared by owned Pokémon and the separate Pyramid expedition team. The regular
// details keep the same markup and behavior; only the run-specific data differs.
export function PokemonIdentityHero({pokemon:c,actions,onEditNickname,editingNickname,nicknameDisabled,spriteSize=132,levelCap=100,className="",afterLevel,children}) {
 return (<div className={`values-hero${className?" "+className:""}`}>
        <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={spriteSize} />
        <div>
          <h2>
            {onEditNickname ? (
              <button
                type="button"
                className="name-edit"
                aria-label={`${c.nickname || speciesLabel(c.species, true)}: change nickname`}
                aria-expanded={!!editingNickname}
                disabled={nicknameDisabled}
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

            </span>
          </h2>
          {c.nickname && (
            <p className="species-name">{speciesWithForm(speciesLabel(c.species, true), c.form)}</p>
          )}
          <p>
            #{String(c.number).padStart(3, "0")} · Level {c.level}{levelCap!=null?` / ${levelCap}`:""}
          </p>
          {afterLevel}
          <div className="type-list">
            {c.types.map((t) => (
              <span className={`type ${t.toLowerCase()}`} key={t}>
                {t}
              </span>
            ))}
          </div>
          {children}
        </div>
        {actions && <div className="pokemon-hero-actions">{actions}</div>}
      </div>);
}
export function PokemonNicknameControl({pokemon:c,onNickname,onCloseNickname,busy,validate,error,className=""}) {
 const [invalid,setInvalid]=useState("");
 return (<div className={`nickname-control${className?" "+className:""}`}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("nickname");
              if (!validate?.(value) && await onNickname(value))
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
                onChange={validate ? e=>setInvalid(validate(e.target.value)) : undefined}
                placeholder={speciesLabel(c.species, true)}
              />
            </label>
            <button className="btn secondary" disabled={busy||!!invalid}>
              Save
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={onCloseNickname}
            >
              Cancel
            </button>
            <small>{invalid||`Leave blank to use ${speciesLabel(c.species,true)}.`}</small>
            {error&&<p role="alert">{error}</p>}
          </form>
        </div>);
}

export function PokemonValues({
  pokemon: c,
  owner,
  actions,
  candyCount = 0,
  onCandies,
  onAllocateEVs,
  evAllocationBlocked,
  onSelectTrait,
  traitBlocked,
  traitItems,
  onHeldItem,
  onMoves,
  onMemories,
  onRibbons,
  onNickname,
  editingNickname,
  onCloseNickname,
  onEditNickname,
  busy,
  caughtSpecies,
  onEvolutionAction,
  buildPlayer,
  onSaveCurrentBuild,
  aiBuildEnabled,
  onAskGemini,
}) {
  const [move, setMove] = useState(null);
  const [abilityOpen, setAbilityOpen] = useState(false);
  const [trait, setTrait] = useState(null);
  const friendship = friendshipOf(c);
  // Lean battle responses omit this static catalog, which is already bundled.
  const reference = c.referenceData ?? speciesData(c.species, c.form);
  const learnedTraits=availableBuildTraining(c);
  const canEditTrait=label=>onSelectTrait&&!traitBlocked&&(
    label==="Nature"&&(learnedTraits.natures.length>1||traitItems?.nature>0)||
    label==="Ability"&&(learnedTraits.abilities.length>1||traitItems?.ability>0&&new Set(speciesData(c.species,c.form)?.abilities||[]).size===2)
  );
  const unlockedTMs = buildPlayer ? unlockedTMMoves(buildPlayer, c) : [];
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
  return (
    <div className="pokemon-values pokemon-detail-values">
      <PokemonIdentityHero pokemon={c} actions={actions} onEditNickname={onEditNickname} editingNickname={editingNickname}><PokerusMark mon={c} detail/></PokemonIdentityHero>
      {onNickname&&editingNickname&&<PokemonNicknameControl pokemon={c} onNickname={onNickname} onCloseNickname={onCloseNickname} busy={busy}/>}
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
            <dd>{canEditTrait(label) ? (
              <button type="button" className="ability-info-button" aria-label={`Choose ${label.toLowerCase()}: ${value}`} aria-haspopup="dialog" onClick={()=>setTrait(label.toLowerCase())}>{value}</button>
            ) : label === "Ability" && abilityText[value] ? (
              <button type="button" className="ability-info-button" aria-label={`Read about ${value}`} aria-haspopup="dialog" onClick={() => setAbilityOpen(true)}>{value}</button>
            ) : value}</dd>
          </div>
        ))}
      </dl>
      {trait && <ActiveTraitDialog key={c.id+trait} pokemon={c} kind={trait} itemStock={traitItems?.[trait]||0} busy={busy} blocked={traitBlocked} onSave={onSelectTrait} onClose={()=>setTrait(null)}/>}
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
      {(onHeldItem || onMoves || onMemories || onRibbons) && (
        <div className={`detail-links${onMemories || onRibbons ? " detail-links-legacy" : ""}`}>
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
          {onMemories && <LegacyLink type="memories" onClick={onMemories} />}
          {onRibbons && <LegacyLink type="ribbons" onClick={onRibbons} />}
        </div>
      )}
      <div className="pokemon-stats-heading">
        <h3>Stats</h3>
        <div className="pokemon-stats-actions">
          {onAllocateEVs && <ActiveEVEditor key={c.id} pokemon={c} onSave={onAllocateEVs} busy={busy} blocked={evAllocationBlocked} />}
          {onCandies && (
            <button type="button" className="btn secondary pokemon-candies-button" onClick={onCandies} aria-haspopup="dialog">
              <FamilyCandy species={c.species} size={24} />
              <span>Candies</span>
              <strong>{candyCount.toLocaleString()}</strong>
            </button>
          )}
        </div>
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
          <EvolutionChecklist key={c.id} pokemon={c} player={buildPlayer} evolutions={reference.evolutions}
            busy={busy} caughtSpecies={caughtSpecies} onAction={onEvolutionAction} />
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
